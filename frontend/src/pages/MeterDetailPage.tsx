import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useConsumption, useMeter } from '../api/hooks';
import { ApiError } from '../api/client';
import { ConsumptionChart } from '../components/ConsumptionChart';
import { EmptyState, ErrorMessage, Spinner } from '../components/States';
import { StatusBadge } from '../components/StatusBadge';
import { TopUpForm } from '../components/TopUpForm';
import { formatDateTime, formatLitres, formatTzs, shiftDate, todayIso } from '../format';
import { validateRange } from '../validation';

export function MeterDetailPage() {
  const { id: idParam } = useParams();
  const id = Number(idParam);
  const validId = Number.isInteger(id) && id > 0;

  const meter = useMeter(id);

  // The chart shows the last 14 days by default; staff can change the range.
  const [from, setFrom] = useState(() => shiftDate(todayIso(), -13));
  const [to, setTo] = useState(() => todayIso());
  const rangeError = validateRange(from, to);
  const consumption = useConsumption(id, from, to, validId && !rangeError);

  if (!validId) return <EmptyState title="That is not a valid meter id." />;
  if (meter.isPending) return <Spinner label="Loading meter…" />;
  if (meter.isError) {
    if (meter.error instanceof ApiError && meter.error.status === 404) {
      return (
        <EmptyState title="This meter does not exist.">
          <Link to="/">Back to all meters</Link>
        </EmptyState>
      );
    }
    return <ErrorMessage error={meter.error} onRetry={() => meter.refetch()} />;
  }

  const m = meter.data.data;
  const totalLitres = consumption.data?.data.reduce((sum, day) => sum + day.litres, 0) ?? 0;

  return (
    <section>
      <p>
        <Link to="/">&larr; All meters</Link>
      </p>
      <h1>
        {m.serial_number} <StatusBadge status={m.status} />
      </h1>

      <div className="grid">
        <div className="card">
          <h2>Meter</h2>
          <dl>
            <dt>Customer</dt>
            <dd>{m.customer.name}</dd>
            <dt>Phone</dt>
            <dd>{m.customer.phone ?? 'Not recorded'}</dd>
            <dt>Installed</dt>
            <dd>{formatDateTime(m.installed_at)}</dd>
            <dt>Last reading</dt>
            <dd>
              {formatDateTime(m.last_reading_at)}
              {m.last_reading_litres !== null && <> ({formatLitres(m.last_reading_litres)} total)</>}
            </dd>
            {m.reasons.length > 0 && (
              <>
                <dt>Alerts</dt>
                <dd className="badges">
                  {m.reasons.map((reason) => (
                    <StatusBadge key={reason} status={reason} />
                  ))}
                </dd>
              </>
            )}
          </dl>
        </div>

        <div className="card">
          <h2>Balance</h2>
          <p className={`balance${m.balance_tzs < 0 ? ' balance-negative' : ''}`}>{formatTzs(m.balance_tzs)}</p>
          <h3>Add credit</h3>
          <TopUpForm meterId={m.id} />
        </div>
      </div>

      <div className="card">
        <h2>Daily consumption</h2>
        <div className="filters">
          <div>
            <label htmlFor="from">From</label>
            <input id="from" type="date" value={from} max={to} onChange={(event) => setFrom(event.target.value)} />
          </div>
          <div>
            <label htmlFor="to">To</label>
            <input id="to" type="date" value={to} min={from} onChange={(event) => setTo(event.target.value)} />
          </div>
        </div>
        {rangeError ? (
          <p className="field-error">{rangeError}</p>
        ) : consumption.isPending ? (
          <Spinner label="Loading chart…" />
        ) : consumption.isError ? (
          <ErrorMessage error={consumption.error} onRetry={() => consumption.refetch()} />
        ) : totalLitres === 0 ? (
          <EmptyState title="No water use recorded in this period." />
        ) : (
          <>
            <p className="muted">Total in this period: {formatLitres(totalLitres)}</p>
            <ConsumptionChart days={consumption.data.data} />
          </>
        )}
      </div>
    </section>
  );
}