import { useState } from 'react'
import { Plus, RefreshCw, Trash2 } from 'lucide-react'
import { api, getErrorMessage } from '../services/api'
import { formatCurrency, formatDate } from '../utils/format'

const blankForm = () => ({ type: 'expense', amount: '', category: '', walletId: '', toWalletId: '', date: new Date().toISOString().slice(0, 10), note: '', isRecurring: false })

export default function TransactionsView({ transactions, wallets, categoryOptions = [], filters, onFiltersChange, onRefresh, onError }) {
  const [form, setForm] = useState(blankForm)
  const [saving, setSaving] = useState(false)
  const categories = categoryOptions.length
    ? categoryOptions
    : [...new Set(transactions.map((item) => item.category).filter(Boolean))].sort()
  const isTransfer = form.type === 'transfer'
  const destinations = wallets.filter((wallet) => wallet._id !== form.walletId)

  const submit = async (event) => {
    event.preventDefault()
    const amount = Number(form.amount)
    if (!form.category.trim() || !form.walletId) return onError('Category and source wallet are required.')
    if (!Number.isFinite(amount) || amount <= 0) return onError('Amount must be greater than zero.')
    if (isTransfer && (!form.toWalletId || form.toWalletId === form.walletId)) return onError('Choose a different destination wallet for the transfer.')
    setSaving(true)
    try {
      await api.transactions.create({ ...form, amount, category: form.category.trim(), toWalletId: isTransfer ? form.toWalletId : null })
      setForm(blankForm())
      onError('')
      onRefresh()
    } catch (err) { onError(getErrorMessage(err)) } finally { setSaving(false) }
  }

  const remove = async (item) => {
    if (!window.confirm('Delete this transaction?')) return
    try { await api.transactions.remove(item._id); onError(''); onRefresh() }
    catch (err) { onError(getErrorMessage(err)) }
  }

  return (
    <div className="view-layout">
      <section className="panel form-panel">
        <div className="panel-heading"><div><p className="eyebrow">RECORD ACTIVITY</p><h2>Add a transaction</h2></div><span className="form-heading-icon"><Plus size={18} /></span></div>
        <form className="form-grid transaction-form" onSubmit={submit}>
          <label className="field">Type<select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value, toWalletId: '' })}><option value="expense">Expense</option><option value="income">Income</option><option value="transfer">Transfer</option></select></label>
          <label className="field">Amount<input type="number" min="0.01" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="0.00" required /></label>
          <label className="field">Category<input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="e.g. Groceries" maxLength="60" required /></label>
          <label className="field">From wallet<select value={form.walletId} onChange={(e) => setForm({ ...form, walletId: e.target.value, toWalletId: e.target.value === form.toWalletId ? '' : form.toWalletId })} required><option value="">Select wallet</option>{wallets.map((wallet) => <option key={wallet._id} value={wallet._id}>{wallet.name}</option>)}</select></label>
          {isTransfer && <label className="field">To wallet<select value={form.toWalletId} onChange={(e) => setForm({ ...form, toWalletId: e.target.value })} required><option value="">Select destination</option>{destinations.map((wallet) => <option key={wallet._id} value={wallet._id}>{wallet.name}</option>)}</select></label>}
          <label className="field">Date<input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required /></label>
          <label className="field field-wide">Note<input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Add a note (optional)" maxLength="250" /></label>
          <label className="checkbox-field field-wide"><input type="checkbox" checked={form.isRecurring} onChange={(e) => setForm({ ...form, isRecurring: e.target.checked })} /><span><RefreshCw size={14} /> Mark as recurring</span></label>
          <button className="primary-button field-wide" type="submit" disabled={saving || !wallets.length}>{saving ? 'Saving…' : <><Plus size={16} /> Add transaction</>}</button>
        </form>
        {!wallets.length && <p className="form-hint">Create a wallet before adding transactions.</p>}
      </section>

      <section className="panel table-panel">
        <div className="panel-heading"><div><p className="eyebrow">MONEY MOVEMENT</p><h2>Transactions <span className="count-pill">{transactions.length}</span></h2></div></div>
        <div className="filter-bar">
          <select aria-label="Filter by wallet" value={filters.walletId} onChange={(e) => onFiltersChange({ ...filters, walletId: e.target.value })}><option value="">All wallets</option>{wallets.map((wallet) => <option key={wallet._id} value={wallet._id}>{wallet.name}</option>)}</select>
          <select aria-label="Filter by type" value={filters.type} onChange={(e) => onFiltersChange({ ...filters, type: e.target.value })}><option value="">All types</option><option value="income">Income</option><option value="expense">Expense</option><option value="transfer">Transfer</option></select>
          <select aria-label="Filter by category" value={filters.category} onChange={(e) => onFiltersChange({ ...filters, category: e.target.value })}><option value="">All categories</option>{categories.map((category) => <option key={category}>{category}</option>)}</select>
        </div>
        {transactions.length ? <div className="table-scroll"><table><thead><tr><th>Activity</th><th>Category</th><th>Wallet</th><th>Date</th><th>Amount</th><th></th></tr></thead><tbody>
          {transactions.map((item) => <tr key={item._id}>
            <td><span className={`type-badge ${item.type}`}>{item.type}</span>{item.isRecurring && <span className="recurring-tag"><RefreshCw size={11} /> Recurring</span>}</td>
            <td><strong>{item.category}</strong>{item.note && <small className="cell-sub">{item.note}</small>}</td>
            <td>{item.walletId?.name || '—'}{item.type === 'transfer' && <small className="cell-sub">to {item.toWalletId?.name || '—'}</small>}</td>
            <td>{formatDate(item.date)}</td>
            <td className={item.type === 'income' ? 'positive' : item.type === 'expense' ? 'negative' : ''}>{item.type === 'income' ? '+' : item.type === 'expense' ? '−' : ''}{formatCurrency(item.amount)}</td>
            <td><button className="mini-icon danger-hover" aria-label={`Delete ${item.category} transaction`} onClick={() => remove(item)}><Trash2 size={15} /></button></td>
          </tr>)}
        </tbody></table></div> : <div className="empty-panel table-empty"><span className="empty-visual">↔</span><strong>No transactions found</strong><small>Add a transaction or adjust your filters.</small></div>}
      </section>
    </div>
  )
}
