// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, afterEach } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '../../mocks/server';
import { useAuthStore } from '../../store/authStore';
import ReauthModal from './ReauthModal';

const BASE = `${import.meta.env.VITE_API_BASE_URL}/api/v1`;

function renderModal() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter>
        <ReauthModal />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

afterEach(() => act(() => useAuthStore.setState({ user: null, sessionExpired: false })));

describe('ReauthModal', () => {
  it('lets the person type their email when the app no longer knows it, and logs in with it', async () => {
    const user = userEvent.setup();
    let body;
    server.use(
      http.post(`${BASE}/auth/login`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ message: 'nope' }, { status: 401 });
      })
    );
    act(() => useAuthStore.setState({ user: { id: 'u1' }, sessionExpired: true }));
    renderModal();

    const email = await screen.findByLabelText('Email');
    expect(email).not.toHaveAttribute('readonly');
    await user.type(email, '  rita@example.com ');
    await user.type(screen.getByLabelText('Password'), 'Secret123!');
    await user.click(screen.getByRole('button', { name: /log in/i }));

    await waitFor(() => expect(body).toMatchObject({ email: 'rita@example.com', password: 'Secret123!' }));
  });

  it('pre-fills the known email, still editable, and asks for a valid one', async () => {
    const user = userEvent.setup();
    act(() => useAuthStore.setState({ user: { id: 'u1', email: 'joe@example.com' }, sessionExpired: true }));
    renderModal();

    const email = await screen.findByLabelText('Email');
    expect(email).toHaveValue('joe@example.com');
    await user.clear(email);
    await user.type(email, 'not-an-email');
    await user.type(screen.getByLabelText('Password'), 'x');
    await user.click(screen.getByRole('button', { name: /log in/i }));
    expect(await screen.findByText('Enter a valid email address.')).toBeInTheDocument();
  });
});
