import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { api, getErrorMessage } from '../services/api'
import { formatCurrency, progressTone } from '../utils/format'

export default function BudgetsView({ budgets, comparison = [], month, onRefresh, onError }) {
  const [form, setForm] = useState({ category: '', monthlyLimit: '' })
  const [saving, setSaving] = useState(false)
  const byCategory = new Map(comparison.map((item) => [item.category, item]))

  const submit = async (event) => {
    event.preventDefault()
    const monthlyLimit = Number(form.monthlyLimit)
    if (!form.category.trim()) return onError('Please enter a budget category.')
    if (!Number.isFinite(monthlyLimit) || monthlyLimit < 1) return onError('Monthly limit must be at least ₹1.')
    setSaving(true)
    try {
      await api.budgets.upsert({ category: form.category.trim(), month, monthlyLimit })
      setForm({ category: '', monthlyLimit: '' })
      onError('')
      onRefresh()
    } catch (err) { onError(getErrorMessage(err)) } finally { setSaving(false) }
  }

  const remove = async (budget) => {
    if (!window.confirm(`Delete the ${budget.category} budget?`)) return
    try { await api.budgets.remove(budget._id); onError(''); onRefresh() }
    catch (err) { onError(getErrorMessage(err)) }
  }

  return (
    <div className="view-layout">
      <section className="panel form-panel">
        <div className="panel-heading"><div><p className="eyebrow">PLAN YOUR SPENDING</p><h2>Add or update a budget</h2></div><span className="form-heading-icon"><Plus size={18} /></span></div>
        <form className="form-grid budget-form" onSubmit={submit}>
          <label className="field">Category<input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="e.g. Dining" maxLength="60" required /></label>
          <label className="field">Monthly limit<input type="number" min="1" step="0.01" value={form.monthlyLimit} onChange={(e) => setForm({ ...form, monthlyLimit: e.target.value })} placeholder="₹ 0.00" required /></label>
          <label className="field">Budget month<input type="month" value={month} readOnly /></label>
          <button className="primary-button field-wide" type="submit" disabled={saving}>{saving ? 'Saving…' : <><Plus size={16} /> Save budget</>}</button>
        </form>
      </section>
      <section className="panel budgets-list-panel">
        <div className="panel-heading"><div><p className="eyebrow">MONTHLY LIMITS</p><h2>Your budgets <span className="count-pill">{budgets.length}</span></h2></div></div>
        {budgets.length ? <div className="budget-list">
          {budgets.map((budget) => {
            const stat = byCategory.get(budget.category) || { spent: 0, percentUsed: 0 }
            const percent = Number(stat.percentUsed) || 0
            const tone = progressTone(percent)
            return <article className="budget-row" key={budget._id}>
              <div className="budget-row-head"><div><strong>{budget.category}</strong><small>{formatCurrency(stat.spent)} of {formatCurrency(budget.monthlyLimit)} spent</small></div><button className="mini-icon danger-hover" aria-label={`Delete ${budget.category} budget`} onClick={() => remove(budget)}><Trash2 size={15} /></button></div>
              <div className="progress-track"><span className={`progress-fill ${tone}`} style={{ width: `${Math.min(percent, 100)}%` }} /></div>
              <div className="progress-meta"><span>{percent.toFixed(1)}% used</span><span>{formatCurrency(Math.max(0, budget.monthlyLimit - stat.spent))} remaining</span></div>
            </article>
          })}
        </div> : <div className="empty-panel"><span className="empty-visual">◎</span><strong>No budgets for this month</strong><small>Set a monthly category limit to stay on top of spending.</small></div>}
      </section>
    </div>
  )
}
