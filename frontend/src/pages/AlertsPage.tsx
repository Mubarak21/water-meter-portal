import { Link } from 'react-router-dom';
import { useAlerts } from '../api/hooks';
import type { AlertReason } from '../api/types';
import { EmptyState, ErrorMessage, Spinner } from '../components/States';
import { StatusBadge } from '../components/StatusBadge';
import { formatDateTime, formatTzs } from '../format';

// These sentences mirror the default business rules of the API (see .env.example).
const EXPLANATIONS: Record<AlertReason, string> = {
  leak: 'Water was used every hour between 00:00 and 05:00 on each of the last 3 nights.',
  offline: 'No reading has arrived in the last 24 hours.',
  low_balance: 'The balance is below TZS 5,000.',
};

export function AlertsPage() {
  const alerts = useAlerts();

  return (
    <section>
      <h1>Alerts</h1>
      {alerts.isPending ? (
        <Spinner label="Loading alerts…" />
      ) : alerts.isError ? (
        <ErrorMessage error={alerts.error} onRetry={() => alerts.refetch()} />
      ) : alerts.data.data.length === 0 ? (
        <EmptyState title="No active alerts. Every meter looks healthy." />
      ) : (
        <>
          <p className="muted">
            {alerts.data.total} {alerts.data.total === 1 ? 'meter needs' : 'meters need'} attention.
          </p>
          <ul className="alert-list">
            {alerts.data.data.map((meter) => (
              <li key={meter.id} className="card">
                <div className="alert-head">
                  <Link to={`/meters/${meter.id}`}>
                    <strong>{meter.serial_number}</strong>
                  </Link>
                  <span>{meter.customer.name}</span>
                </div>
                <ul className="reasons">
                  {meter.reasons.map((reason) => (
                    <li key={reason}>
                      <StatusBadge status={reason} /> {EXPLANATIONS[reason]}
                    </li>
                  ))}
                </ul>
                <p className="muted">
                  Last reading: {formatDateTime(meter.last_reading_at)} &middot; Balance: {formatTzs(meter.balance_tzs)}
                </p>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}