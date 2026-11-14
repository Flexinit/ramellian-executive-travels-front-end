// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, renderHook, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '../../mocks/server';
import { useAuthStore } from '../../store/authStore';
import ChauffeurAssignModal, { isChauffeurAccount, useCanAssignChauffeur } from './ChauffeurAssignModal';

const BASE = `${import.meta.env.VITE_API_BASE_URL}/api/v1`;

const USERS = [
  { id: 'u-renter', email: 'rita@example.com', firstName: 'Rita', roles: [] },
  { id: 'u-chauf', email: 'joe@example.com', firstName: 'Joe', lastName: 'Kamau', roles: ['CHAUFFEUR'] },
  { id: 'u-off', email: 'old@example.com', firstName: 'Old', roles: ['CHAUFFEUR'], enabled: false },
];

function renderModal(props = {}) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter>
        <ChauffeurAssignModal isOpen onClose={() => {}} bookingId="b1" {...props} />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

afterEach(() => useAuthStore.setState({ user: null }));

describe('ChauffeurAssignModal', () => {
  it('offers only enabled accounts with a chauffeur role, and sends PUT /bookings/{id}/chauffeur { chauffeurId }', async () => {
    const user = userEvent.setup();
    let sent;
    server.use(
      http.get(`${BASE}/users/admin`, () => HttpResponse.json(USERS)),
      http.put(`${BASE}/bookings/b1/chauffeur`, async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ id: 'b1', chauffeurEmail: 'joe@example.com' });
      })
    );
    renderModal();

    const select = await screen.findByLabelText('Chauffeur');
    const labels = [...select.querySelectorAll('option')].map((o) => o.textContent);
    expect(labels).toEqual(['Choose a chauffeur', 'Joe Kamau (joe@example.com)']);

    await user.selectOptions(select, 'u-chauf');
    await user.click(screen.getByRole('button', { name: 'Assign' }));
    await waitFor(() => expect(sent).toEqual({ chauffeurId: 'u-chauf' }));
  });

  it('preselects the current chauffeur by email', async () => {
    server.use(http.get(`${BASE}/users/admin`, () => HttpResponse.json(USERS)));
    renderModal({ currentChauffeurEmail: 'joe@example.com' });
    await waitFor(() => expect(screen.getByLabelText('Chauffeur')).toHaveValue('u-chauf'));
  });

  it('explains how to create the role when no account has it', async () => {
    server.use(http.get(`${BASE}/users/admin`, () => HttpResponse.json([USERS[0]])));
    renderModal();
    expect(await screen.findByText(/no account has a chauffeur role yet/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Assign' })).toBeDisabled();
  });
});

describe('who can assign a chauffeur', () => {
  it('needs USER_MANAGE in the token — a token without a permission list does not count', () => {
    useAuthStore.setState({ user: { id: 'a', permissions: ['USER_MANAGE'] } });
    expect(renderHook(() => useCanAssignChauffeur()).result.current).toBe(true);
    useAuthStore.setState({ user: { id: 'o', permissions: ['VEHICLE_CREATE'] } });
    expect(renderHook(() => useCanAssignChauffeur()).result.current).toBe(false);
    useAuthStore.setState({ user: { id: 'o' } });
    expect(renderHook(() => useCanAssignChauffeur()).result.current).toBe(false);
  });

  it('treats DRIVER roles as chauffeurs too', () => {
    expect(isChauffeurAccount({ roles: ['ROLE_DRIVER'] })).toBe(true);
    expect(isChauffeurAccount({ roles: ['CAR_OWNER'] })).toBe(false);
  });
});
