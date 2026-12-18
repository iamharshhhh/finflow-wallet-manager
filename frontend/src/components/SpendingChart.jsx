import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatCurrency } from '../utils/format'

export default function SpendingChart({ data = [] }) {
  return (
    <section className="panel chart-panel">
      <div className="panel-heading"><div><p className="eyebrow">WHERE IT GOES</p><h2>Spending by category</h2></div><span className="chart-period">This month</span></div>
      {data.length ? (
        <div className="chart-wrap">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 4, right: 12, left: 0, bottom: 3 }}>
              <CartesianGrid stroke="#edf1ee" vertical={false} />
              <XAxis dataKey="category" axisLine={false} tickLine={false} tick={{ fill: '#849188', fontSize: 10 }} />
              <YAxis axisLine={false} tickLine={false} tick={{ fill: '#849188', fontSize: 10 }} tickFormatter={(value) => `₹${value}`} width={48} />
              <Tooltip formatter={(value) => formatCurrency(value)} cursor={{ fill: '#f5f8f6' }} />
              <Bar dataKey="total" fill="#39966c" radius={[5, 5, 0, 0]} maxBarSize={42} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : <div className="empty-chart"><span className="empty-visual">↗</span><strong>No expenses yet</strong><small>Expense categories will appear here once you add transactions.</small></div>}
    </section>
  )
}
