import { ArrowDownLeft, ArrowUpRight, Landmark, TrendingUp } from 'lucide-react'
import { formatCurrency } from '../utils/format'

const cards = [
  { key: 'totalBalance', label: 'Total Balance', icon: Landmark, tone: 'green', sub: (data) => `${data.walletCount || 0} active wallets` },
  { key: 'monthlyIncome', label: 'Monthly Income', icon: ArrowDownLeft, tone: 'mint', sub: () => 'Money received' },
  { key: 'monthlyExpense', label: 'Monthly Expense', icon: ArrowUpRight, tone: 'peach', sub: () => 'Money spent' },
  { key: 'netCashFlow', label: 'Net Cash Flow', icon: TrendingUp, tone: 'blue', sub: () => 'Income minus expense' },
]

export default function SummaryCards({ dashboard }) {
  return (
    <section className="summary-grid" aria-label="Monthly financial summary">
      {cards.map(({ key, label, icon: Icon, tone, sub }) => (
        <article className="summary-card" key={key}>
          <div className={`summary-icon ${tone}`}><Icon size={18} /></div>
          <p>{label}</p>
          <strong>{formatCurrency(dashboard[key])}</strong>
          <small>{sub(dashboard)}</small>
        </article>
      ))}
    </section>
  )
}
