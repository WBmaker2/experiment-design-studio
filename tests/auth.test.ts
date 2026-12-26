import { describe, expect, it } from 'vitest';
import { googleAccountFrom } from '../server/auth';

const verified = {
  uid: 'google_1',
  email: 'Teacher@Example.com',
  email_verified: true,
  name: '김선생',
  firebase: { sign_in_provider: 'google.com' },
};

describe('Google ID token claims', () => {
  it('accepts a verified Google account', () => {
    expect(googleAccountFrom(verified)).toEqual({
      uid: 'google_1',
      email: 'Teacher@Example.com',
      name: '김선생',
    });
  });

  it('uses the email when the account has no name', () => {
    expect(googleAccountFrom({ ...verified, name: ' ' }).name).toBe('Teacher@Example.com');
  });

  it('rejects an unverified email', () => {
    expect(() => googleAccountFrom({ ...verified, email_verified: false })).toThrowError(
      expect.objectContaining({ status: 403, code: 'EMAIL_NOT_VERIFIED' }),
    );
  });

  it('rejects other sign-in methods, even with a verified email', () => {
    expect(() =>
      googleAccountFrom({ ...verified, firebase: { sign_in_provider: 'password' } }),
    ).toThrowError(expect.objectContaining({ status: 403, code: 'GOOGLE_ACCOUNT_REQUIRED' }));
  });
});
