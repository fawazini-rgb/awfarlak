// Claude model used to read flyer photos (uploads.ts) and Instagram offer posts (instagram.ts).
// Fawaz chose Haiku 5.5 (cheapest), 2026-12-20. Override with the repo variable CLAUDE_MODEL.
export const MODEL = process.env.CLAUDE_MODEL ?? 'claude-haiku-5-5';
