import { useState, type FormEvent } from 'react';
import { useTopUp } from '../api/hooks';
import { formatTzs } from '../format';
import { validateTopUp } from '../validation';

export function TopUpForm({ meterId }: { meterId: number }) {
  const [amount, setAmount] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const topUp = useTopUp(meterId);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSuccess(null);
    const problem = validateTopUp(amount);
    setFieldError(problem);
    if (problem) return;

    const value = Number(amount.trim().replace(/,/g, ''));
    topUp.mutate(value, {
      onSuccess: (result) => {
        setAmount('');
        setSuccess(`Added ${formatTzs(value)}. The new balance is ${formatTzs(result.balance_tzs)}.`);
      },
    });
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="topup-form">
      <label htmlFor="topup-amount">Amount (TZS)</label>
      <div className="topup-row">
        <input
          id="topup-amount"
          inputMode="numeric"
          autoComplete="off"
          placeholder="10000"
          value={amount}
          onChange={(event) => {
            setAmount(event.target.value);
            setFieldError(null);
          }}
          aria-invalid={fieldError ? true : undefined}
          aria-describedby="topup-feedback"
        />
        <button type="submit" disabled={topUp.isPending}>
          {topUp.isPending ? 'Adding…' : 'Add credit'}
        </button>
      </div>
      <div id="topup-feedback" aria-live="polite">
        {fieldError && <p className="field-error">{fieldError}</p>}
        {topUp.isError && <p className="field-error">{topUp.error.message}</p>}
        {success && <p className="field-success">{success}</p>}
      </div>
    </form>
  );
}