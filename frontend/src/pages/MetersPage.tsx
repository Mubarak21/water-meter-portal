import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMeters } from '../api/hooks';
import { EmptyState, ErrorMessage, Spinner } from '../components/States';
import { Pagination } from '../components/Pagination';
import { StatusBadge } from '../components/StatusBadge';
import { formatDateTime, formatTzs } from '../format';
import { useDebouncedValue } from '../hooks/useDebouncedValue';

const PAGE_SIZE = 10;

export function MetersPage() {
  // Search, filter and page live in the URL, so refresh and the back button work.
  const [params, setParams] = useSearchParams();
  const search = params.get('q') ?? '';
  const status = params.get('status') ?? '';
  const page = Math.max(1, parseInt(params.get('page') ?? '1', 10) || 1);

  function updateParams(changes: Record<string, string | undefined>) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    setParams(next, { replace: true });
  }

  // The text box updates instantly; the URL (and so the request) only after 300 ms of silence.
  const [searchText, setSearchText] = useState(search);
  const debouncedSearch = useDebouncedValue(searchText.trim(), 300);
  useEffect(() => {
    if (debouncedSearch !== search) updateParams({ q: debouncedSearch, page: undefined });
    // Only react when the debounced text changes, not whenever the URL changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  const meters = useMeters({ search, status, page, pageSize: PAGE_SIZE });
  const filtersActive = Boolean(search || status);

  function clearFilters() {
    setSearchText('');
    setParams({}, { replace: true });
  }

  return (
    <section>
      <h1>Meters</h1>

      <div className="filters">
        <div>
          <label htmlFor="search">Search by serial number or customer</label>
          <input
            id="search"
            type="search"
            placeholder="WM-0003 or Amina"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
          />
        </div>
        <div>
          <label htmlFor="status">Status</label>
          <select
            id="status"
            value={status}
            onChange={(event) => updateParams({ status: event.target.value || undefined, page: undefined })}
          >
            <option value="">All statuses</option>
            <option value="ok">OK</option>
            <option value="low_balance">Low balance</option>
            <option value="offline">Offline</option>
            <option value="leak">Leak</option>
          </select>
        </div>
      </div>

      {meters.isPending ? (
        <Spinner label="Loading meters…" />
      ) : meters.isError ? (
        <ErrorMessage error={meters.error} onRetry={() => meters.refetch()} />
      ) : meters.data.data.length === 0 ? (
        <EmptyState title={filtersActive ? 'No meters match your search.' : 'There are no meters yet.'}>
          {filtersActive && (
            <button type="button" onClick={clearFilters}>
              Clear search and filters
            </button>
          )}
        </EmptyState>
      ) : (
        <>
          <div className={`table-wrap${meters.isPlaceholderData ? ' is-stale' : ''}`}>
            <table>
              <thead>
                <tr>
                  <th>Serial</th>
                  <th>Customer</th>
                  <th>Last reading</th>
                  <th className="num">Balance</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {meters.data.data.map((meter) => (
                  <tr key={meter.id}>
                    <td>
                      <Link to={`/meters/${meter.id}`}>{meter.serial_number}</Link>
                    </td>
                    <td>{meter.customer.name}</td>
                    <td>{formatDateTime(meter.last_reading_at)}</td>
                    <td className="num">{formatTzs(meter.balance_tzs)}</td>
                    <td>
                      <StatusBadge status={meter.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            page={meters.data.page}
            totalPages={meters.data.totalPages}
            total={meters.data.total}
            onPageChange={(next) => updateParams({ page: next > 1 ? String(next) : undefined })}
          />
        </>
      )}
    </section>
  );
}