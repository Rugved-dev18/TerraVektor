import { describe, it, expect } from 'vitest';
import { getApiErrorMessage } from './apiError';

describe('getApiErrorMessage', () => {
  it('prefers the server detail', () => {
    const err = { message: 'Request failed', response: { data: { detail: 'DB down', message: 'x' } } };
    expect(getApiErrorMessage(err, 'fallback')).toBe('DB down');
  });

  it('falls back to server message, then error message, then default', () => {
    expect(getApiErrorMessage({ response: { data: { message: 'bad' } } }, 'f')).toBe('bad');
    expect(getApiErrorMessage(new Error('Network Error'), 'f')).toBe('Network Error');
    expect(getApiErrorMessage({}, 'f')).toBe('f');
  });
});
