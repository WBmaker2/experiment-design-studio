import type { Plugin } from 'vite';
import { handleStudioApi } from './studioApi';

async function apiMiddleware(
  req: import('node:http').IncomingMessage,
  res: import('node:http').ServerResponse,
  next: (error?: unknown) => void,
) {
  if (!req.url?.startsWith('/api/')) {
    next();
    return;
  }
  try {
    await handleStudioApi(req, res);
  } catch (error) {
    console.error('[studio-api] middleware failure', error);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(
        JSON.stringify({
          error: {
            code: 'INTERNAL',
            message: '스튜디오 서버에 문제가 생겼어요.',
            retryable: true,
          },
        }),
      );
    }
  }
}

export function studioApiPlugin(): Plugin {
  return {
    name: 'experiment-studio-api',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        void apiMiddleware(req, res, next);
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        void apiMiddleware(req, res, next);
      });
    },
  };
}
