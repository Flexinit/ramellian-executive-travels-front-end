import { describe, it, expect, beforeEach } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '../mocks/server';
import { useAuthStore, refreshSession, _rotationMessage } from './authStore';

const BASE = `${import.meta.env.VITE_API_BASE_URL}/api/v1`;
const state = () => useAuthStore.getState();

beforeEach(() => {
  state().clearAuth();
  state().setToken('access-1', 'refresh-1');
});

describe('refreshSession — single-use refresh tokens shared between tabs', () => {
  it('renews with the refresh token and keeps the new pair', async () => {
    server.use(http.post(`${BASE}/auth/refresh`, () => HttpResponse.json({ accessToken: 'access-2', refreshToken: 'refresh-2' })));
    await expect(refreshSession()).resolves.toBe('access-2');
    expect(state().refreshToken).toBe('refresh-2');
  });

  it('when refused because another tab just renewed, takes that tab\'s new pair instead of ending the session', async () => {
    server.use(
      http.post(`${BASE}/auth/refresh`, () => {
        // The other tab's renewal lands while ours is being refused.
        setTimeout(() => _rotationMessage('refresh-1', 'access-from-other-tab', 'refresh-from-other-tab'), 50);
        return HttpResponse.json({ message: 'Invalid refresh token' }, { status: 401 });
      })
    );
    await expect(refreshSession()).resolves.toBe('access-from-other-tab');
    expect(state().refreshToken).toBe('refresh-from-other-tab');
    expect(state().sessionExpired).toBe(false);
  });

  it('still rejects when refused and no other tab renewed — the session really ended', async () => {
    server.use(http.post(`${BASE}/auth/refresh`, () => HttpResponse.json({ message: 'expired' }, { status: 401 })));
    await expect(refreshSession()).rejects.toBeTruthy();
  }, 5000);

  it("ignores another tab's renewal of a different session", () => {
    _rotationMessage('someone-elses-refresh', 'their-access', 'their-refresh');
    expect(state().token).toBe('access-1');
    expect(state().refreshToken).toBe('refresh-1');
  });
});
