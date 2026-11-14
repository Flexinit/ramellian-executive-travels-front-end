import React, { useState } from 'react';
import { Eye } from 'lucide-react';
import Card from '../ui/Card';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import Spinner from '../ui/Spinner';
import ErrorBanner from '../ui/ErrorBanner';
import EmptyState from '../ui/EmptyState';
import Pagination from '../ui/Pagination';
import B2cCallbackDetailModal from './B2cCallbackDetailModal';
import { usePagination } from '../../hooks/usePagination';
import { b2cSucceeded, useB2cCallbacks } from '../../hooks/useDisbursements';
import { apiErrorMessage } from '../../lib/apiError';
import { formatCurrency, formatDateTime } from '../../lib/utils';

/**
 * Every M-Pesa payout result Safaricom has sent back (`GET /admin/disbursements/b2c-callbacks`), newest first, a page
 * at a time with Per page; **View** opens one with every field (`B2cCallbackDetailModal`). The **Safaricom results**
 * tab of Owner Payouts.
 */
export default function B2cCallbackList() {
  const { data, isLoading, isError, error, refetch } = useB2cCallbacks();
  const list = Array.isArray(data) ? data : [];
  const pager = usePagination(list, 10);
  const [open, setOpen] = useState(null);

  if (isLoading) return <div className="flex justify-center py-12"><Spinner size="lg" label="Loading payout results" /></div>;
  if (isError) return <ErrorBanner message={apiErrorMessage(error, 'Could not load the payout results.')} onRetry={refetch} />;
  if (list.length === 0) {
    return <EmptyState title="No payout results yet" description="Each time an owner is paid by M-Pesa, Safaricom's answer appears here." />;
  }

  return (
    <div className="flex flex-col gap-3">
      {pager.pageItems.map((c) => {
        const ok = b2cSucceeded(c);
        return (
          <Card key={c.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0 flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-ink font-semibold">{c.receiverPartyPublicName || 'M-Pesa payout'}</span>
                <Badge label={ok ? 'Paid' : 'Failed'} variant={ok ? 'success' : 'danger'} />
              </div>
              {c.resultDesc && <p className="text-sm text-muted break-words">{c.resultDesc}</p>}
              <p className="text-xs text-muted">
                {c.receivedAt && `Received ${formatDateTime(c.receivedAt)}`}
                {c.transactionReceipt && ` · receipt ${c.transactionReceipt}`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {c.transactionAmount != null && (
                <span className="text-lg font-bold text-ink tabular-nums">{formatCurrency(Number(c.transactionAmount) || 0)}</span>
              )}
              <Button size="sm" variant="outline" onClick={() => setOpen(c)}>
                <Eye size={14} aria-hidden="true" /> View
              </Button>
            </div>
          </Card>
        );
      })}
      <Pagination {...pager.props} noun="results" />
      <B2cCallbackDetailModal callback={open} onClose={() => setOpen(null)} />
    </div>
  );
}
