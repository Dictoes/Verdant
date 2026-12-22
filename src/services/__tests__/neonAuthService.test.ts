import { beforeEach, describe, expect, it, vi } from 'vitest';

const { signUpEmail } = vi.hoisted(() => ({
  signUpEmail: vi.fn(),
}));

vi.mock('../../lib/backend', () => ({ isNeonAuthEnabled: true }));
vi.mock('../../lib/authClient', () => ({
  authClient: {
    signUp: { email: signUpEmail },
  },
}));

import { signUpUser } from '../authService';

describe('Neon authService', () => {
  beforeEach(() => {
    signUpEmail.mockReset();
  });

  it('sends required legal-consent fields when creating a Neon account', async () => {
    signUpEmail.mockResolvedValue({
      data: {
        user: {
          id: 'neon-user-1',
          email: 'alice@example.com',
          name: 'Alice',
          emailVerified: false,
          createdAt: new Date('2026-12-22T00:00:00.000Z'),
        },
      },
    });

    const result = await signUpUser({
      email: 'Alice@Example.com',
      password: 'Password123',
      displayName: 'Alice',
      legalVersion: '2026-12-v1',
    });

    expect(signUpEmail).toHaveBeenCalledWith({
      email: 'alice@example.com',
      password: 'Password123',
      name: 'Alice',
      legalAcceptedAt: expect.any(String),
      legalVersion: '2026-12-v1',
    });
    expect(result.user?.email).toBe('alice@example.com');
    expect(result.error).toBeUndefined();
  });
});
