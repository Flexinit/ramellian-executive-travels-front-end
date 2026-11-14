// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '../../mocks/server';
import TwoSidedDocumentUploadCard from './TwoSidedDocumentUploadCard';

// jsdom has no canvas: the two photos are "combined" into a tiny blob.
vi.mock('../../lib/composeFrontBack', () => ({ composeFrontBack: async () => new Blob(['x'], { type: 'image/jpeg' }) }));

const BASE = `${import.meta.env.VITE_API_BASE_URL}/api/v1`;
const photo = (name) => new File(['img'], name, { type: 'image/jpeg' });

function renderCard(type) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <TwoSidedDocumentUploadCard type={type} title="Driving Licence" />
    </QueryClientProvider>
  );
}

async function addBothSides(user) {
  await user.upload(screen.getAllByLabelText('Front').find((el) => el.tagName === 'INPUT'), photo('front.jpg'));
  await user.upload(screen.getAllByLabelText('Back').find((el) => el.tagName === 'INPUT'), photo('back.jpg'));
}

describe('TwoSidedDocumentUploadCard — driving licence number', () => {
  it('saves a typed licence number to the profile (PATCH /users/me) and then uploads the photos', async () => {
    const user = userEvent.setup();
    const calls = [];
    server.use(
      http.patch(`${BASE}/users/me`, async ({ request }) => {
        calls.push(['profile', await request.json()]);
        return HttpResponse.json({ id: 'u1', email: 'r@example.com' });
      }),
      http.post(`${BASE}/documents`, ({ request }) => {
        calls.push(['upload', new URL(request.url).searchParams.get('documentType')]);
        return HttpResponse.json({ id: 'd1', documentType: 'DRIVING_LICENSE', reviewStatus: 'PENDING' });
      })
    );
    renderCard('DRIVING_LICENSE');

    await addBothSides(user);
    await user.type(screen.getByLabelText(/licence number/i), '  DL-123456  ');
    await user.click(screen.getByRole('button', { name: /submit both sides/i }));

    await waitFor(() => expect(calls).toEqual([['profile', { drivingLicenceNumber: 'DL-123456' }], ['upload', 'DRIVING_LICENSE']]));
  });

  it('uploads without touching the profile when no number is typed', async () => {
    const user = userEvent.setup();
    let patched = false;
    let uploaded = false;
    server.use(
      http.patch(`${BASE}/users/me`, () => {
        patched = true;
        return HttpResponse.json({});
      }),
      http.post(`${BASE}/documents`, () => {
        uploaded = true;
        return HttpResponse.json({ id: 'd1' });
      })
    );
    renderCard('DRIVING_LICENSE');

    await addBothSides(user);
    await user.click(screen.getByRole('button', { name: /submit both sides/i }));
    await waitFor(() => expect(uploaded).toBe(true));
    expect(patched).toBe(false);
  });

  it('asks for the number only on a driving licence', () => {
    renderCard('PROOF_OF_ADDRESS');
    expect(screen.queryByLabelText(/licence number/i)).not.toBeInTheDocument();
  });
});
