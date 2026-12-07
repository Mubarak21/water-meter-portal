import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { ConsumptionDay } from '../api/types';
import { formatLitres } from '../format';

export function ConsumptionChart({ days }: { days: ConsumptionDay[] }) {
  return (
    <div className="chart" role="img" aria-label="Bar chart of litres used per day">
      <ResponsiveContainer width="100%" height={280}>
        <BarChart data={days} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="date" tickFormatter={(value: string) => value.slice(5)} />
          <YAxis unit=" L" width={64} />
          <Tooltip formatter={(value) => formatLitres(Number(value))} labelFormatter={(label) => `Date: ${label}`} />
          <Bar dataKey="litres" name="Litres used" fill="#2563eb" radius={[3, 3, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}