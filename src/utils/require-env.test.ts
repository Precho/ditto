import { requireEnv } from '@/utils/require-env';

describe('requireEnv', () => {
  it('returns the value when it is set', () => {
    expect(requireEnv('MY_VAR', 'hello')).toBe('hello');
  });

  it('throws when the value is undefined', () => {
    expect(() => requireEnv('MY_VAR', undefined)).toThrow(
      'Missing required environment variable "MY_VAR"'
    );
  });

  it('throws when the value is an empty string', () => {
    expect(() => requireEnv('MY_VAR', '')).toThrow(
      'Missing required environment variable "MY_VAR"'
    );
  });
});
