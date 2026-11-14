import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Modal from '../ui/Modal';
import Select from '../ui/Select';
import Button from '../ui/Button';
import Spinner from '../ui/Spinner';
import ErrorBanner from '../ui/ErrorBanner';
import { useAssignChauffeur } from '../../hooks/useBookings';
import { useAdminUsers } from '../../hooks/useAdminUsers';
import { useAuthStore } from '../../store/authStore';
import { PERMISSIONS } from '../../lib/permissions';
import { userDisplayName } from '../../lib/adminUsers';
import { apiErrorMessage } from '../../lib/apiError';

/** An account that drives for Ramellian: it holds a role named like CHAUFFEUR or DRIVER (roles are made in Roles & Permissions). */
export const isChauffeurAccount = (user) =>
  user?.enabled !== false && Array.isArray(user?.roles) && user.roles.some((r) => /CHAUFFEUR|DRIVER/i.test(String(r)));

/**
 * Whether the signed-in person can assign a chauffeur. `PUT /bookings/{id}/chauffeur` takes the chauffeur's account id
 * (`ChauffeurAssignmentRequest.chauffeurId`, live spec 2026-11-14), and only `GET /users/admin` (USER_MANAGE) lists
 * accounts, so for now it's administrators only; owners are told it isn't available yet (see docs/backend-requests.md).
 * Checked strictly: a token with no permission list doesn't count.
 */
export function useCanAssignChauffeur() {
  const permissions = useAuthStore((s) => s.user?.permissions);
  return Array.isArray(permissions) && permissions.includes(PERMISSIONS.USER_MANAGE);
}

/**
 * Picks the chauffeur for a chauffeured booking from the accounts holding a chauffeur role.
 *
 * @param {boolean} isOpen
 * @param {function} onClose
 * @param {string} bookingId
 * @param {string} [currentChauffeurEmail] — `BookingResponse.chauffeurEmail`, pre-selected when it matches an account
 */
export default function ChauffeurAssignModal({ isOpen, onClose, bookingId, currentChauffeurEmail }) {
  const users = useAdminUsers({ enabled: isOpen });
  const assign = useAssignChauffeur();
  const chauffeurs = (Array.isArray(users.data) ? users.data : []).filter(isChauffeurAccount);
  const [chauffeurId, setChauffeurId] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const current = chauffeurs.find((u) => currentChauffeurEmail && u.email === currentChauffeurEmail);
    setChauffeurId(current?.id || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, users.data, currentChauffeurEmail]);

  function handleSubmit(e) {
    e.preventDefault();
    if (!chauffeurId) return;
    assign.mutate({ bookingId, chauffeurId }, { onSuccess: onClose });
  }

  let body;
  if (users.isLoading) {
    body = <div className="flex justify-center py-6"><Spinner label="Loading chauffeurs" /></div>;
  } else if (users.isError) {
    body = (
      <ErrorBanner
        message={users.error?.response?.status === 403 ? 'Assigning a chauffeur is not available to your account.' : apiErrorMessage(users.error, 'Could not load the chauffeurs.')}
        onRetry={users.error?.response?.status === 403 ? undefined : users.refetch}
      />
    );
  } else if (chauffeurs.length === 0) {
    body = (
      <p className="text-sm text-muted">
        No account has a chauffeur role yet. Create a role named <strong className="text-ink">CHAUFFEUR</strong> in{' '}
        <Link to="/admin/roles" className="text-accent hover:underline focus-ring rounded">Roles &amp; Permissions</Link>, then give
        it to each driver in <Link to="/admin/users" className="text-accent hover:underline focus-ring rounded">Users</Link>.
      </p>
    );
  } else {
    body = (
      <Select
        label="Chauffeur"
        name="chauffeurId"
        placeholder="Choose a chauffeur"
        value={chauffeurId}
        onChange={(e) => setChauffeurId(e.target.value)}
        options={chauffeurs.map((u) => ({ value: u.id, label: `${userDisplayName(u)}${userDisplayName(u) !== u.email ? ` (${u.email})` : ''}` }))}
      />
    );
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Assign Chauffeur">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {body}
        <div className="flex gap-3 justify-end">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={assign.isPending} disabled={!chauffeurId}>
            Assign
          </Button>
        </div>
      </form>
    </Modal>
  );
}
