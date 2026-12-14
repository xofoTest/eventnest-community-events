import { describe, expect, it } from 'vitest';
import { getApiProxyTarget } from './apiProxy';

describe('Vite API proxy', () => {
  it('uses the configured API port and falls back to the default', () => {
    expect(getApiProxyTarget('4321', undefined)).toBe('http://localhost:4321');
    expect(getApiProxyTarget(undefined, '5432')).toBe('http://localhost:5432');
    expect(getApiProxyTarget(undefined, undefined)).toBe('http://localhost:3001');
  });
});
