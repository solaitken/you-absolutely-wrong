"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createOpenCodeProvider = createOpenCodeProvider;
const types_1 = require("./types");
function createOpenCodeProvider(config) {
    const apiUrl = config.baseUrl.replace(/\/$/, '');
    return {
        name: `OpenCode/${config.model}`,
        async chat(messages) {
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
                    throw new types_1.LlmError(`OpenCode API error ${response.status}`, 'api_5xx', response.status);
                }
                if (response.status >= 400) {
                    throw new types_1.LlmError(`OpenCode API error ${response.status}`, 'api_4xx', response.status);
                }
                const data = (await response.json());
                const content = data.choices[0]?.message?.content;
                const finishReason = data.choices[0]?.finish_reason;
                if (!content) {
                    console.error('OpenCode empty response:', JSON.stringify({
                        finishReason,
                        choicesLength: data.choices?.length,
                        rawFirstChoice: JSON.stringify(data.choices?.[0]).slice(0, 300),
                        status: response.status,
                    }));
                    // Retry once on empty content — model sometimes stutters
                    throw new types_1.LlmError(`Empty content (finish_reason=${finishReason ?? 'none'})`, 'api_5xx', response.status);
                }
                return content;
            }
            catch (err) {
                clearTimeout(timeout);
                if (err instanceof types_1.LlmError)
                    throw err;
                const error = err;
                if (error.name === 'AbortError') {
                    throw new types_1.LlmError('OpenCode timeout', 'timeout');
                }
                throw new types_1.LlmError(`Network error: ${error.message}`, 'network');
            }
        },
    };
}
