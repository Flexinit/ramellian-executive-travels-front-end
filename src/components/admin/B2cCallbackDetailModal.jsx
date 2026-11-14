import React from 'react';
import Badge from '../ui/Badge';
import Modal from '../ui/Modal';
import { DetailList, DetailRow } from '../ui/DetailList';
import { b2cSucceeded } from '../../hooks/useDisbursements';
import { formatCurrency, formatDateTime } from '../../lib/utils';

const money = (n) => n != null && formatCurrency(Number(n) || 0);

const rows = (c) =>
  [
    ['Result', <Badge key="r" label={b2cSucceeded(c) ? 'Paid' : 'Failed'} variant={b2cSucceeded(c) ? 'success' : 'danger'} />],
    ["Safaricom's message", c.resultDesc],
    ['Result code', c.resultCode != null && String(c.resultCode)],
    ['M-Pesa receipt', c.transactionReceipt && <span className="font-semibold tracking-wide">{c.transactionReceipt}</span>],
    ['Amount', money(c.transactionAmount)],
    ['Paid to', c.receiverPartyPublicName],
    ['Registered M-Pesa customer', c.recipientIsRegisteredCustomer && (c.recipientIsRegisteredCustomer === 'Y' ? 'Yes' : c.recipientIsRegisteredCustomer === 'N' ? 'No' : c.recipientIsRegisteredCustomer)],
    ['Completed (Safaricom)', c.transactionCompletedDateTime],
    ['Received', c.receivedAt && formatDateTime(c.receivedAt)],
    ['Utility account balance', money(c.b2cUtilityAccountAvailableFunds)],
    ['Working account balance', money(c.b2cWorkingAccountAvailableFunds)],
    ['Charges account balance', money(c.b2cChargesPaidAccountAvailableFunds)],
    ['Transaction ID', c.transactionId],
    ['Conversation ID', c.conversationId],
    ['Originator conversation ID', c.originatorConversationId],
    ['Result type', c.resultType != null && String(c.resultType)],
    ['Payout ID', c.disbursementId],
    ['Result ID', c.id],
  ].filter(([, value]) => value);

/**
 * One M-Pesa payout result from Safaricom (`B2cCallbackResultResponse`), every field it carries.
 *
 * @param {object|null} callback — the result to show; `null` keeps the modal closed
 * @param {function} onClose
 */
export default function B2cCallbackDetailModal({ callback, onClose }) {
  return (
    <Modal isOpen={!!callback} onClose={onClose} title="M-Pesa payout result" size="md">
      {callback && (
        <DetailList>
          {rows(callback).map(([label, value]) => (
            <DetailRow key={label} label={label}>{value}</DetailRow>
          ))}
        </DetailList>
      )}
    </Modal>
  );
}
