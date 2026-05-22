"use strict";
/**
 * LLM provider interface.
 * All providers must implement this contract.
 * Add new providers by implementing `LlmProvider` and registering in `index.ts`.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.LlmError = void 0;
class LlmError extends Error {
    kind;
    status;
    constructor(message, kind, status) {
        super(message);
        this.name = 'LlmError';
        this.kind = kind;
        this.status = status;
    }
}
exports.LlmError = LlmError;
