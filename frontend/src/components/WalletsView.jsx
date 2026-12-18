import { useState } from 'react'
import { ArrowUpRight, Landmark, Plus, Trash2, Wallet as WalletIcon } from 'lucide-react'
import { api, getErrorMessage } from '../services/api'
import { formatCurrency } from '../utils/format'

const walletTypes = ['bank', 'cash', 'credit', 'upi']
const typeLabels = { bank: 'Bank account', cash: 'Cash', credit: 'Credit card', upi: 'UPI' }

export default function WalletsView({ wallets, onRefresh, onError }) {
  const [form, setForm] = useState({ name: '', type: 'bank', balance: '0', currency: 'INR' })
  const [saving, setSaving] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    const balance = Number(form.balance)
    if (!form.name.trim()) return onError('Please enter a wallet name.')
    if (!Number.isFinite(balance) || balance < 0) return onError('Opening balance must be zero or more.')
    setSaving(true)
    try {
      await api.wallets.create({ ...form, name: form.name.trim(), balance })
      setForm({ name: '', type: 'bank', balance: '0', currency: 'INR' })
      onError('')
      onRefresh()
    } catch (err) { onError(getErrorMessage(err)) } finally { setSaving(false) }
  }

  const remove = async (wallet) => {
    if (!window.confirm(`Delete "${wallet.name}"?`)) return
    try { await api.wallets.remove(wallet._id); onError(''); onRefresh() }
    catch (err) { onError(getErrorMessage(err)) }
  }

  return (
    <div className="view-layout">
      <section className="panel form-panel">
        <div className="panel-heading"><div><p className="eyebrow">ADD AN ACCOUNT</p><h2>Create a wallet</h2></div><span className="form-heading-icon"><Plus size={18} /></span></div>
        <form className="form-grid" onSubmit={submit}>
          <label className="field field-wide">Wallet name<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Everyday account" maxLength="60" required /></label>
          <label className="field">Wallet type<select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>{walletTypes.map((type) => <option value={type} key={type}>{typeLabels[type]}</option>)}</select></label>
          <label className="field">Opening balance<input type="number" min="0" step="0.01" value={form.balance} onChange={(e) => setForm({ ...form, balance: e.target.value })} required /></label>
          <button className="primary-button field-wide" type="submit" disabled={saving}>{saving ? 'Saving…' : <><Plus size={16} /> Add wallet</>}</button>
        </form>
      </section>
      <section className="wallets-section">
        <div className="section-heading"><div><p className="eyebrow">YOUR ACCOUNTS</p><h2>All wallets <span className="count-pill">{wallets.length}</span></h2></div></div>
        {wallets.length ? <div className="wallet-grid">
          {wallets.map((wallet, index) => (
            <article className={`wallet-card wallet-card-${index % 3}`} key={wallet._id}>
              <div className="wallet-card-top"><span className="wallet-visual"><Landmark size={20} /></span><button className="mini-icon danger-hover" aria-label={`Delete ${wallet.name}`} onClick={() => remove(wallet)}><Trash2 size={16} /></button></div>
              <span className="wallet-type">{typeLabels[wallet.type] || wallet.type}</span>
              <h3>{wallet.name}</h3>
              <strong className="wallet-balance">{formatCurrency(wallet.balance)}</strong>
              <div className="wallet-footer"><span>{wallet.currency || 'INR'} account</span><ArrowUpRight size={15} /></div>
            </article>
          ))}
        </div> : <div className="empty-panel"><span className="empty-visual"><WalletIcon /></span><strong>No wallets yet</strong><small>Add your first wallet above to start tracking your finances.</small></div>}
      </section>
    </div>
  )
}
