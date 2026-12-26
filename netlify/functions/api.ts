import serverless from 'serverless-http';
import { createApp } from '../../server/app';

const app = createApp();

const serverlessHandler = serverless(app, {
  binary: ['image/*', 'video/*', 'application/octet-stream'],
});

export const handler = async (event: Record<string, any>, context: Record<string, any>) => {
  // Normalize Netlify redirect path so Express always receives /api/... routes
  const rawPath: string = event.rawPath || event.path || '';
  if (rawPath.startsWith('/.netlify/functions/api')) {
    const normalized = `/api${rawPath.slice('/.netlify/functions/api'.length)}` || '/api';
    event.path = normalized;
    if (event.rawPath) event.rawPath = normalized;
  }

  return serverlessHandler(event, context);
};
