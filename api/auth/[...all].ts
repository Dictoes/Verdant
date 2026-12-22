import type { IncomingMessage, ServerResponse } from 'node:http';
import { toNodeHandler } from 'better-auth/node';
import { getAuth } from '../../server/auth.js';

export default function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  return toNodeHandler(getAuth())(req, res);
}
