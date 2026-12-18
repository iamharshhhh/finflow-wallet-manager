import { formatCurrency, progressTone } from '../utils/format'

export default function BudgetProgress({ budgets = [] }) {
  return (
    <section className="panel budget-progress-panel">
      <div className="panel-heading"><div><p className="eyebrow">MONTHLY PLAN</p><h2>Budget vs. actual</h2></div></div>
      {budgets.length ? (
        <div className="progress-list">
          {budgets.map((budget) => {
            const percent = Number(budget.percentUsed) || 0
            const tone = progressTone(percent)
            return (
              <div className="progress-item" key={budget.category}>
                <div className="progress-title"><strong>{budget.category}</strong><span className={`percent ${tone}`}>{percent.toFixed(1)}%</span></div>
                <div className="progress-track"><span className={`progress-fill ${tone}`} style={{ width: `${Math.min(percent, 100)}%` }} /></div>
                <div className="progress-meta"><span>{formatCurrency(budget.spent)} spent</span><span>of {formatCurrency(budget.monthlyLimit)}</span></div>
              </div>
            )
          })}
        </div>
      ) : <div className="empty-chart compact"><span className="empty-visual">◎</span><strong>No budgets set</strong><small>Create a monthly budget to track your spending.</small></div>}
    </section>
  )
}
