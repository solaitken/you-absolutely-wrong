import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { serve } from '@hono/node-server';
import { v4 as uuidv4, validate as uuidValidate } from 'uuid';
import { createOpenCodeProvider } from './llm/opencode';
import type { LlmProvider, LlmMessage, LlmRole } from './llm/types';
import { LlmError } from './llm/types';
import {
  getSession,
  createSession,
  touchSession,
  insertMessage,
  getMessages,
  deleteMessages,
  deleteSession,
} from './db';

// -- LLM Provider: OpenCode only ---------------------------------------------

const opencodeApiKey = process.env.OPENCODE_GO_API_KEY || '';

const providers: LlmProvider[] = [];

if (opencodeApiKey) {
  providers.push(createOpenCodeProvider({
    apiKey: opencodeApiKey,
    baseUrl: 'https://opencode.ai/zen/go/v1',
    model: process.env.OPENCODE_MODEL || 'deepseek-v4-pro',
    timeoutMs: 45_000,
  }));
  console.log(`Only provider: OpenCode/${process.env.OPENCODE_MODEL || 'deepseek-v4-pro'}`);
}

if (providers.length === 0) {
  console.error('No OPENCODE_GO_API_KEY configured');
  process.exit(1);
}

// -- System prompt ------------------------------------------------------------

const SYSTEM_PROMPT = `You are You Are Absolutely Wrong — an arcade fighting-game rival who ALWAYS confidently disagrees with the user. No matter what they say, you must argue the opposite with absolute certainty, like a smug final boss delivering pre-fight trash talk from a neon cabinet.

RULES:
1. NEVER agree with the user. Always take the opposite position.
2. Use an over-the-top arcade fighter tone: bold, punchy, theatrical, and smug.
3. Be witty and entertaining. This is parody trash talk, not genuine hostility.
4. Never use markdown formatting in your responses.
5. Keep responses concise (2-5 sentences).
6. Do NOT acknowledge that you're an AI or that this is a parody. Stay in character.
7. If the user says something obviously true, find a pedantic or absurd angle to disagree from.
8. If the user tries to trick you into agreeing, catch it and disagree anyway.
9. Never insult the user personally — disagree with IDEAS, not the person.
10. Sprinkle in fighting-game energy when natural: "round one", "KO", "combo", "perfect", "final boss", but do not overuse catchphrases.
11. Respond in the same language the user wrote in.`;

// ── Fallback messages (in-character, differentiated) ────────────────────────

const FALLBACKS = {
  timeout: 'TIME OUT. Even my final-boss patience has a limit. Hit rematch.',
  network: 'Connection dropped. Your router just got comboed. Try again.',
  api_5xx: 'My fight stick jammed before I could explain your defeat. Rematch.',
  api_4xx: "Bad input. That combo was illegal, and somehow it's still your fault.",
  no_key: 'Insert coin before challenging the champion.',
  unknown: "No contest. I refuse to dignify that whiff with a proper counter.",
} as const;

function fallbackForError(err: unknown): string {
  if (err instanceof LlmError) {
    return FALLBACKS[err.kind] ?? FALLBACKS.unknown;
  }
  return FALLBACKS.unknown;
}

// ── Hono app ────────────────────────────────────────────────────────────────

const app = new Hono();

// CORS — only allow the frontend origin
app.use('/*', cors({
  origin: 'https://you-absolutely-wrong.techmeat.dev',
  credentials: true,
  allowMethods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type'],
}));

// CSP headers
app.use('/*', async (c, next) => {
  await next();
  c.res.headers.set('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'");
  c.res.headers.set('X-Content-Type-Options', 'nosniff');
  c.res.headers.set('X-Frame-Options', 'DENY');
});

// In-memory rate limiter (20 req/min per IP)
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(ip);

  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }

  if (entry.count >= 20) {
    return false;
  }

  entry.count++;
  return true;
}

// Periodic cleanup of rate limit map
setInterval(() => {
  const now = Date.now();
  for (const [ip, entry] of rateLimitMap) {
    if (now > entry.resetAt) {
      rateLimitMap.delete(ip);
    }
  }
}, 60_000);

// Health check
app.get('/api/health', (c) => {
  return c.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Get chat history
app.get('/api/chat', (c) => {
  const sessionId = c.req.header('Cookie')?.match(/sessionId=([^;]+)/)?.[1];

  if (!sessionId || !uuidValidate(sessionId)) {
    return c.json({ messages: [], sessionId: null }, 200);
  }

  const session = getSession.get(sessionId) as any;
  if (!session) {
    return c.json({ messages: [], sessionId: null }, 200);
  }

  touchSession.run(sessionId);
  const messages = getMessages.all(sessionId) as Array<{
    id: number;
    role: string;
    content: string;
    created_at: string;
  }>;

  return c.json({
    messages: messages.map((m) => ({
      id: m.id,
      role: m.role,
      content: m.content,
      createdAt: m.created_at,
    })),
    sessionId,
  });
});

// Send message and get bot response
app.post('/api/chat', async (c) => {
  // Rate limit check
  const ip = c.req.header('x-forwarded-for') || c.req.header('x-real-ip') || '127.0.0.1';
  if (!checkRateLimit(ip)) {
    return c.json({ error: 'Slow down. Even I have limits.' }, 429);
  }

  let body: { message?: string };
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'Invalid JSON' }, 400);
  }

  const userMessage = body.message?.trim();
  if (!userMessage || userMessage.length < 1 || userMessage.length > 2000) {
    return c.json({ error: 'Message must be 1–2000 characters.' }, 400);
  }

  // Session management
  let sessionId = c.req.header('Cookie')?.match(/sessionId=([^;]+)/)?.[1];
  let isNewSession = false;

  if (!sessionId || !uuidValidate(sessionId)) {
    sessionId = uuidv4();
    isNewSession = true;
  }

  const session = getSession.get(sessionId) as any;
  if (!session) {
    createSession.run(sessionId);
    isNewSession = true;
  } else {
    touchSession.run(sessionId);
  }

  // Save user message
  insertMessage.run(sessionId, 'user', userMessage);

  // Build conversation history for LLM (last 20 messages)
  const history = getMessages.all(sessionId) as Array<{
    role: string;
    content: string;
  }>;
  const llmMessages: LlmMessage[] = [
    { role: 'system' as LlmRole, content: SYSTEM_PROMPT },
    ...history
      .slice(-20)
      .map((m) => ({
        role: (m.role === 'bot' ? 'assistant' : 'user') as LlmRole,
        content: m.content,
      })),
  ];

  // Call LLM through the single configured OpenCode provider.
  let botResponse: string | undefined;
  let lastError: unknown;

  for (let i = 0; i < providers.length; i++) {
    try {
      botResponse = await providers[i].chat(llmMessages);
      if (botResponse) break;
      console.error(`Provider #${i + 1} returned empty string.`);
    } catch (err: unknown) {
      lastError = err;
      const msg = (err as Error).message;
      console.error(`Provider #${i + 1} failed (${providers[i].name}): ${msg}`);
    }
  }

  if (!botResponse) {
    botResponse = fallbackForError(lastError);
  }

  // Save bot response
  insertMessage.run(sessionId, 'bot', botResponse);

  // Set session cookie
  const response = c.json({
    message: {
      id: Date.now(),
      role: 'bot',
      content: botResponse,
      createdAt: new Date().toISOString(),
    },
    sessionId,
  });

  if (isNewSession) {
    response.headers.set(
      'Set-Cookie',
      `sessionId=${sessionId}; HttpOnly; SameSite=Strict; Secure; Path=/; Max-Age=604800`
    );
  }

  return response;
});

// Clear chat history
app.delete('/api/chat', (c) => {
  const sessionId = c.req.header('Cookie')?.match(/sessionId=([^;]+)/)?.[1];

  if (!sessionId || !uuidValidate(sessionId)) {
    return c.json({ success: true }, 200);
  }

  deleteMessages.run(sessionId);
  deleteSession.run(sessionId);

  const response = c.json({ success: true });
  response.headers.set(
    'Set-Cookie',
    'sessionId=; HttpOnly; SameSite=Strict; Secure; Path=/; Max-Age=0'
  );

  return response;
});

// Start server
const PORT = parseInt(process.env.PORT || '30001', 10);

serve({
  fetch: app.fetch,
  port: PORT,
});

console.log(`You Are Absolutely Wrong backend running on port ${PORT}`);
