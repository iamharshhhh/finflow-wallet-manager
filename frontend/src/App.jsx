import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { ArrowDownUp, LayoutDashboard, Wallet, ReceiptText, PiggyBank, RefreshCw, CircleDollarSign } from 'lucide-react'
import { api, getErrorMessage } from './services/api'
import { currentMonth } from './utils/format'
import SummaryCards from './components/SummaryCards'
import BudgetProgress from './components/BudgetProgress'
import WalletsView from './components/WalletsView'
import TransactionsView from './components/TransactionsView'
import BudgetsView from './components/BudgetsView'
import './App.css'

const SpendingChart = lazy(() => import('./components/SpendingChart'))

const tabs = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'wallets', label: 'Wallets', icon: Wallet },
  { id: 'transactions', label: 'Transactions', icon: ReceiptText },
  { id: 'budgets', label: 'Budgets', icon: PiggyBank },
]

const emptyDashboard = {
  totalBalance: 0,
  walletCount: 0,
  monthlyIncome: 0,
  monthlyExpense: 0,
  netCashFlow: 0,
  categoryBreakdown: [],
  budgetComparison: [],
  upcomingRecurring: [],
}

function App() {
  const [month, setMonth] = useState(currentMonth())
  const [activeTab, setActiveTab] = useState('dashboard')
  const [dashboard, setDashboard] = useState(emptyDashboard)
  const [wallets, setWallets] = useState([])
  const [transactions, setTransactions] = useState([])
  const [budgets, setBudgets] = useState([])
  const [filters, setFilters] = useState({ walletId: '', type: '', category: '' })
  const [categoryOptions, setCategoryOptions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  const refresh = useCallback(() => setRefreshKey((key) => key + 1), [])

  useEffect(() => {
    let active = true
    const load = async () => {
      setLoading(true)
      setError('')
      try {
        const transactionParams = Object.fromEntries(
          Object.entries({ month, ...filters }).filter(([, value]) => Boolean(value))
        )
        const [summary, walletList, transactionList, budgetList] = await Promise.all([
          api.dashboard.summary(month),
          api.wallets.list(),
          api.transactions.list(transactionParams),
          api.budgets.list(month),
        ])
        if (!active) return
        setDashboard(summary)
        setWallets(walletList)
        setTransactions(transactionList)
        setBudgets(budgetList)
        const hasFilters = Boolean(filters.walletId || filters.type || filters.category)
        const nextCategories = transactionList.map((item) => item.category).filter(Boolean)
        setCategoryOptions((prev) =>
          hasFilters
            ? [...new Set([...prev, ...nextCategories, ...(summary.categoryBreakdown || []).map((item) => item.category)])].sort()
            : [...new Set(nextCategories)].sort()
        )
      } catch (err) {
        if (active) setError(getErrorMessage(err))
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => { active = false }
  }, [month, filters, refreshKey])

  const content = {
    dashboard: (
      <>
        <SummaryCards dashboard={dashboard} />
        <div className="dashboard-grid">
          <Suspense fallback={<section className="panel chart-panel chart-loading">Loading chart…</section>}>
            <SpendingChart data={dashboard.categoryBreakdown} />
          </Suspense>
          <BudgetProgress budgets={dashboard.budgetComparison} />
        </div>
        <section className="panel recurring-panel">
          <div className="panel-heading">
            <div><p className="eyebrow">STAY ON TRACK</p><h2>Recurring activity</h2></div>
            <button className="text-button" onClick={() => setActiveTab('transactions')}>View transactions</button>
          </div>
          {dashboard.upcomingRecurring?.length ? (
            <div className="simple-list">
              {dashboard.upcomingRecurring.map((item) => (
                <div className="simple-row" key={item._id}>
                  <span className="activity-icon"><RefreshCw size={17} /></span>
                  <div className="row-main"><strong>{item.category}</strong><small>{item.walletId?.name || 'Wallet'} · {new Date(item.date).toLocaleDateString('en-IN')}</small></div>
                  <strong className={item.type === 'income' ? 'positive' : 'negative'}>{item.type === 'income' ? '+' : '−'}{Number(item.amount).toLocaleString('en-IN', { style: 'currency', currency: 'INR' })}</strong>
                </div>
              ))}
            </div>
          ) : <p className="empty-inline">No recurring transactions this month.</p>}
        </section>
      </>
    ),
    wallets: <WalletsView wallets={wallets} onRefresh={refresh} onError={setError} />,
    transactions: <TransactionsView transactions={transactions} wallets={wallets} categoryOptions={categoryOptions} filters={filters} onFiltersChange={setFilters} onRefresh={refresh} onError={setError} />,
    budgets: <BudgetsView budgets={budgets} comparison={dashboard.budgetComparison} month={month} onRefresh={refresh} onError={setError} />,
  }[activeTab]

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" onClick={(event) => { event.preventDefault(); setActiveTab('dashboard') }}>
          <span className="brand-mark"><CircleDollarSign size={23} /></span><span>fin<span className="brand-accent">flow</span></span>
        </a>
        <p className="nav-caption">WORKSPACE</p>
        <nav className="side-nav" aria-label="Main navigation">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button key={id} className={`nav-item ${activeTab === id ? 'active' : ''}`} onClick={() => setActiveTab(id)}>
              <Icon size={19} strokeWidth={1.8} /><span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-note"><span className="status-dot" /> Your finances, in focus</div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="mobile-brand"><span className="brand-mark"><CircleDollarSign size={21} /></span> fin<span className="brand-accent">flow</span></div>
          <div className="topbar-spacer" />
          <label className="month-picker"><span>Period</span><input aria-label="Select month" type="month" value={month} onChange={(event) => { if (event.target.value) { setMonth(event.target.value); setCategoryOptions([]); setFilters((prev) => (prev.category ? { ...prev, category: '' } : prev)) } }} /></label>
          <button className="icon-button" aria-label="Refresh data" onClick={refresh}><RefreshCw size={17} /></button>
        </header>

        <div className="page-content">
          <div className="page-title">
            <div><p className="eyebrow">PERSONAL FINANCE</p><h1>{tabs.find((tab) => tab.id === activeTab)?.label}</h1><p className="page-subtitle">A clear view of your money, all in one place.</p></div>
            <div className="title-decoration"><ArrowDownUp size={20} /><span>Smart money moves</span></div>
          </div>
          {error && <div className="error-banner" role="alert"><span>{error}</span><button aria-label="Dismiss error" onClick={() => setError('')}>×</button></div>}
          {loading && <div className="loading-bar"><span /></div>}
          <div className={loading ? 'content-dimmed' : ''}>{content}</div>
          <footer className="page-footer">FinFlow <span>·</span> Make every rupee count</footer>
        </div>
      </main>
    </div>
  )
}

export default App
