import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export function ReadinessBarChart({
  data,
}: {
  data: Array<{ name: string; score: number }>;
}) {
  if (data.length === 0) return null;

  return (
    <div className="h-56 w-full" data-testid="readiness-chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-chart-grid)" vertical={false} />
          <XAxis
            dataKey="name"
            tick={{ fontSize: 12, fill: 'var(--color-chart-label)' }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            domain={[0, 100]}
            tick={{ fontSize: 12, fill: 'var(--color-chart-label)' }}
            axisLine={false}
            tickLine={false}
            unit="%"
          />
          <Tooltip
            formatter={(value: unknown) => [`${String(value)}%`, 'Mandatory Readiness']}
            cursor={{ fill: 'var(--color-chart-grid)', opacity: 0.55 }}
            contentStyle={{
              backgroundColor: 'var(--color-surface)',
              borderRadius: '8px',
              border: 'none',
              color: 'var(--color-chart-label)',
              fontSize: '12px',
            }}
            itemStyle={{ color: 'var(--color-chart-label)' }}
          />
          <Bar dataKey="score" radius={[6, 6, 0, 0]} maxBarSize={48}>
            {data.map((entry, idx) => (
              <Cell
                key={idx}
                fill={
                  entry.score >= 100
                    ? 'var(--color-success)'
                    : entry.score >= 60
                    ? 'var(--color-primary)'
                    : 'var(--color-warning)'
                }
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
