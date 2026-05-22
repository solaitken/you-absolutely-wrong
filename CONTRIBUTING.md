# Contributing to You Are Absolutely Wrong

Keep changes small and verify both sides before deployment.

## Checks

```bash
cd backend && npm install && npm run build
cd frontend && npm install && npm run build && npm test
```

## Notes

- Do not commit local env files, SQLite data, build output, or deploy keys.
- The only LLM provider is OpenCode with `deepseek-v4-pro`.
- Keep the UI in the arcade fighter style: pixel font, dark surfaces, neon yellow, magenta, and cyan.
