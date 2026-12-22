import { createAuthClient } from 'better-auth/react';
import { inferAdditionalFields } from 'better-auth/client/plugins';

export const authClient = createAuthClient({
  baseURL: typeof window === 'undefined' ? undefined : window.location.origin,
  plugins: [
    inferAdditionalFields({
      user: {
        legalAcceptedAt: { type: 'string', required: true, input: true },
        legalVersion: { type: 'string', required: true, input: true },
      },
    }),
  ],
});
