import { createApiApp } from '../server/app.ts';

// Vercel Serverless Function entry point (keeps Express /api/v1/* working on Vercel
// while AI Studio / standalone Node continues using server.ts).
const app = createApiApp();

export default app;
