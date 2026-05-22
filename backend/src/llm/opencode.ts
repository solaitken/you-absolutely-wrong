/**
 * OpenCode Go provider via opencode.ai.
 * OpenAI-compatible endpoint for DeepSeek V4 Flash and other models.
 */
import type { LlmConfig, LlmMessage, LlmProvider } from './types';
import { LlmError } from './types';

export function createOpenCodeProvider(config: LlmConfig): LlmProvider {
  const apiUrl = config.baseUrl.replace(/\/$/, '');

  return {
    name: `OpenCode/${config.model}`,

    async chat(messages: LlmMessage[]): Promise<string> {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), config.timeoutMs);

      try {
        const response = await fetch(`${apiUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${config.apiKey}`,
          },
          body: JSON.stringify({
            model: config.model,
            messages,
            temperature: 0.9,
          }),
          signal: controller.signal,
        });

        clearTimeout(timeout);

        if (response.status >= 500) {
          throw new LlmError(
            `OpenCode API error ${response.status}`,
            'api_5xx',
            response.status,
          );
        }

        if (response.status >= 400) {
          throw new LlmError(
            `OpenCode API error ${response.status}`,
            'api_4xx',
            response.status,
          );
        }

        const data = (await response.json()) as {
          choices: Array<{
            message: { content: string };
            finish_reason?: string;
          }>;
        };

        const content = data.choices[0]?.message?.content;
        const finishReason = data.choices[0]?.finish_reason;

        if (!content) {
          console.error(
            'OpenCode empty response:',
            JSON.stringify({
              finishReason,
              choicesLength: data.choices?.length,
              rawFirstChoice: JSON.stringify(data.choices?.[0]).slice(0, 300),
              status: response.status,
            }),
          );
          // Retry once on empty content — model sometimes stutters
          throw new LlmError(
            `Empty content (finish_reason=${finishReason ?? 'none'})`,
            'api_5xx',
            response.status,
          );
        }

        return content;
      } catch (err: unknown) {
        clearTimeout(timeout);

        if (err instanceof LlmError) throw err;

        const error = err as Error;
        if (error.name === 'AbortError') {
          throw new LlmError('OpenCode timeout', 'timeout');
        }

        throw new LlmError(
          `Network error: ${error.message}`,
          'network',
        );
      }
    },
  };
}
