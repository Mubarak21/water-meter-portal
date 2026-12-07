import type { AlertReason, MeterStatus } from '../api/types';

const LABELS: Record<MeterStatus | AlertReason, string> = {
  ok: 'OK',
  low_balance: 'Low balance',
  offline: 'Offline',
  leak: 'Leak',
};

// A text label as well as a colour, so the status is clear without relying on colour alone.
export function StatusBadge({ status }: { status: MeterStatus | AlertReason }) {
  return <span className={`badge badge-${status}`}>{LABELS[status]}</span>;
}