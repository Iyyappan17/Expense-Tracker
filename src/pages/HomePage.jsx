import React, { useMemo } from 'react';
import {
  Plus,
  ArrowUpRight,
  ArrowDownRight,
  Wallet,
  ArrowRight,
  Receipt,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatCurrency, formatDateDisplay } from '../utils/format';

export default function HomePage() {
  const {
    user,
    transactions,
    totals,
    preferences,
    openAddTx,
    navigateTo,
    openBillModal,
  } = useApp();

  const recentTransactions = useMemo(() => {
    return [...transactions]
      .sort((a, b) => {
        if (b.date !== a.date) return b.date.localeCompare(a.date);
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      })
      .slice(0, 5);
  }, [transactions]);

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Welcome back, {user?.username}!</h1>
          <p className="page-subtitle">Track your expenses, achieve your goals</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openAddTx}>
          <Plus size={18} strokeWidth={2.5} />
          <span>Add Transaction</span>
        </button>
      </header>

      <section className="summary-grid" aria-label="Financial Summary">
        <div className="summary-card summary-card-coral">
          <div>
            <div className="summary-label">Total Balance</div>
            <div className="summary-value">
              {formatCurrency(totals.balance, preferences.currency)}
            </div>
          </div>
          <div className="summary-icon-badge" aria-hidden="true">
            <Wallet size={22} />
          </div>
        </div>

        <div className="summary-card summary-card-lavender">
          <div>
            <div className="summary-label">Total Income</div>
            <div className="summary-value">
              {formatCurrency(totals.income, preferences.currency)}
            </div>
          </div>
          <div className="summary-icon-badge" aria-hidden="true">
            <ArrowUpRight size={22} />
          </div>
        </div>

        <div className="summary-card summary-card-coral">
          <div>
            <div className="summary-label">Total Expenses</div>
            <div className="summary-value">
              {formatCurrency(totals.expense, preferences.currency)}
            </div>
          </div>
          <div className="summary-icon-badge" aria-hidden="true">
            <Receipt size={22} />
          </div>
        </div>
      </section>

      <div className="home-actions-row">
        <section className="card">
          <div className="flex-between mb-16">
            <h2 className="section-title" style={{ margin: 0 }}>
              Recent Transactions
            </h2>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => navigateTo('history')}
            >
              <span>View All</span>
              <ArrowRight size={16} />
            </button>
          </div>

          {recentTransactions.length === 0 ? (
            <div className="empty-state">
              <Receipt size={36} style={{ margin: '0 auto', opacity: 0.5 }} />
              <div className="empty-state-title">No transactions yet</div>
              <p style={{ margin: '0 0 14px', fontSize: '0.88rem' }}>
                Add your first income or expense to start tracking.
              </p>
              <button type="button" className="btn btn-yellow btn-sm" onClick={openAddTx}>
                <Plus size={16} />
                <span>Quick Add Transaction</span>
              </button>
            </div>
          ) : (
            <div className="tx-list">
              {recentTransactions.map((tx) => (
                <div key={tx.id} className="tx-item">
                  <div className={`tx-item-icon ${tx.type}`} aria-hidden="true">
                    {tx.type === 'income' ? (
                      <ArrowUpRight size={18} />
                    ) : (
                      <ArrowDownRight size={18} />
                    )}
                  </div>
                  <div className="tx-item-main">
                    <div className="tx-item-title">
                      {tx.description || tx.shopName || tx.category}
                    </div>
                    <div className="tx-item-meta">
                      <span className={`badge ${tx.type === 'income' ? 'badge-income' : 'badge-expense'}`}>
                        {tx.category}
                      </span>
                      <span>{formatDateDisplay(tx.date)}</span>
                      <span>{tx.paymentMethod}</span>
                      {tx.billImageId && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ minHeight: 24, padding: '0 6px', fontSize: '0.75rem' }}
                          onClick={() => openBillModal(tx.billImageId)}
                        >
                          View Bill
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="tx-item-right">
                    <span className={`tx-amount ${tx.type === 'income' ? 'text-income' : 'text-expense'}`}>
                      {tx.type === 'income' ? '+' : '-'}
                      {formatCurrency(tx.amount, preferences.currency)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card card-lavender">
          <div className="flex-row mb-16" style={{ gap: 8 }}>
            <Zap size={20} />
            <h2 className="section-title" style={{ margin: 0 }}>
              Quick Add Transaction
            </h2>
          </div>
          <p style={{ margin: '0 0 16px', fontSize: '0.9rem', fontWeight: 500 }}>
            Record a new expense or income entry, or scan a receipt in seconds.
          </p>
          <div className="form-grid" style={{ gap: 10 }}>
            <button type="button" className="btn btn-primary" onClick={openAddTx}>
              <Plus size={18} strokeWidth={2.5} />
              <span>Add Transaction</span>
            </button>
            <button
              type="button"
              className="btn btn-yellow"
              onClick={() => navigateTo('scanner')}
            >
              <span>Scan a Bill</span>
              <ArrowRight size={16} />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
