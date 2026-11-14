import React from 'react';
import Input from '../ui/Input';

/** `ProfileRequest.drivingLicenceNumber` — optional, at most 100 characters (live spec 2026-11-14). */
export const LICENCE_NUMBER_MAX = 100;

/** What's wrong with a typed licence number, or '' when it's fine (empty is fine: it's optional). */
export function licenceNumberError(value) {
  return String(value || '').trim().length > LICENCE_NUMBER_MAX ? `Licence number must be ${LICENCE_NUMBER_MAX} characters or fewer` : '';
}

/**
 * The optional driving licence number, typed beside the licence photos (Documents page and the checkout document step)
 * and saved to the profile with `PATCH /users/me` `{ drivingLicenceNumber }` when the photos go up. The backend doesn't
 * send it back on the user, so the field always starts empty.
 *
 * @param {string} value
 * @param {(value: string) => void} onChange
 * @param {boolean} [disabled]
 */
export default function LicenceNumberField({ value, onChange, disabled = false }) {
  return (
    <Input
      label="Licence number (optional)"
      name="drivingLicenceNumber"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      maxLength={LICENCE_NUMBER_MAX}
      autoComplete="off"
      disabled={disabled}
      error={licenceNumberError(value)}
      hint="As printed on your licence."
    />
  );
}
