import React, { useMemo, useState } from 'react';
import { Search, Plus, Pencil, Trash2, Image as ImageIcon, FilterX, History } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatCurrency, formatDateDisplay } from '../utils/format';

export default function HistoryPage() {
  const {
    transactions,
    categories,
    preferences,
    openAddTx,
    openEditTx,
    deleteTransaction,
    requestConfirm,
    openBillModal,
  } = useApp();

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const allCategoryOptions = useMemo(() => {
    const set = new Set([
      ...(categories.expense || []),
      ...(categories.income || []),
      ...transactions.map((t) => t.category).filter(Boolean),
    ]);
    return Array.from(set);
  }, [categories, transactions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...transactions]
      .filter((tx) => {
        if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
        if (categoryFilter !== 'all' && tx.category !== categoryFilter) return false;
        if (dateFrom && tx.date < dateFrom) return false;
        if (dateTo && tx.date > dateTo) return false;
        if (q) {
          const hay = [
            tx.description,
            tx.category,
            tx.paymentMethod,
            tx.shopName,
            String(tx.amount),
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (b.date !== a.date) return b.date.localeCompare(a.date);
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      });
  }, [transactions, search, typeFilter, categoryFilter, dateFrom, dateTo]);

  const hasActiveFilters = search || typeFilter !== 'all' || categoryFilter !== 'all' || dateFrom || dateTo;

  const clearFilters = () => {
    setSearch('');
    setTypeFilter('all');
    setCategoryFilter('all');
    setDateFrom('');
    setDateTo('');
  };

  const confirmDelete = (tx) => {
    requestConfirm({
      title: 'Delete Transaction',
      message: `Are you sure you want to delete this ${tx.type} of ${formatCurrency(tx.amount, preferences.currency)} (${tx.category})?`,
      confirmText: 'Delete',
      danger: true,
      onConfirm: () => deleteTransaction(tx.id),
    });
  };

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">History</h1>
          <p className="page-subtitle">
            {filtered.length} {filtered.length === 1 ? 'transaction' : 'transactions'}
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openAddTx}>
          <Plus size={18} />
          <span>Add Transaction</span>
        </button>
      </header>

      {/* Filters */}
      <section className="card mb-16" aria-label="Filter Transactions">
        <div className="form-grid form-grid-2">
          <div className="form-field">
            <label htmlFor="hist-search" className="form-label">
              Search
            </label>
            <div style={{ position: 'relative' }}>
              <Search
                size={16}
                style={{
                  position: 'absolute',
                  left: 12,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                }}
              />
              <input
                id="hist-search"
                type="search"
                className="form-input"
                style={{ paddingLeft: 36 }}
                placeholder="Search description, category, amount..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="form-grid form-grid-2">
            <div className="form-field">
              <label htmlFor="hist-type" className="form-label">
                Type
              </label>
              <select
                id="hist-type"
                className="form-select"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
              >
                <option value="all">All Types</option>
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="hist-cat" className="form-label">
                Category
              </label>
              <select
                id="hist-cat"
                className="form-select"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="all">All Categories</option>
                {allCategoryOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="hist-from" className="form-label">
              From Date
            </label>
            <input
              id="hist-from"
              type="date"
              className="form-input"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
            />
          </div>

          <div className="form-field">
            <label htmlFor="hist-to" className="form-label">
              To Date
            </label>
            <input
              id="hist-to"
              type="date"
              className="form-input"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
            />
          </div>
        </div>

        {hasActiveFilters && (
          <div className="mt-12">
            <button type="button" className="btn btn-secondary btn-sm" onClick={clearFilters}>
              <FilterX size={16} />
              <span>Clear Filters</span>
            </button>
          </div>
        )}
      </section>

      {/* Transactions List */}
      <section className="card">
        {filtered.length === 0 ? (
          <div className="empty-state">
            <History size={36} style={{ margin: '0 auto', opacity: 0.45 }} />
            <div className="empty-state-title">No matching transactions</div>
            <p style={{ margin: 0, fontSize: '0.88rem' }}>
              {hasActiveFilters
                ? 'Try adjusting your search or filter criteria.'
                : 'Add a transaction to see it here.'}
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="tx-list tx-mobile-only">
              {filtered.map((tx) => (
                <div key={tx.id} className="tx-item" style={{ alignItems: 'flex-start' }}>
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
                    </div>
                    <div className="flex-row mt-12">
                      {tx.billImageId && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => openBillModal(tx.billImageId)}
                        >
                          <ImageIcon size={15} />
                          <span>Bill</span>
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => openEditTx(tx)}
                      >
                        <Pencil size={15} />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm text-expense"
                        onClick={() => confirmDelete(tx)}
                        aria-label="Delete transaction"
                      >
                        <Trash2 size={15} />
                      </button>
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

            {/* Desktop Table */}
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Category</th>
                    <th>Description</th>
                    <th>Payment</th>
                    <th style={{ textAlign: 'right' }}>Amount</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((tx) => (
                    <tr key={tx.id}>
                      <td style={{ whiteSpace: 'nowrap' }}>{formatDateDisplay(tx.date)}</td>
                      <td>
                        <span className={`badge ${tx.type === 'income' ? 'badge-income' : 'badge-expense'}`}>
                          {tx.category}
                        </span>
                      </td>
                      <td>{tx.description || tx.shopName || <span className="text-muted">—</span>}</td>
                      <td>{tx.paymentMethod}</td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <span className={`tx-amount ${tx.type === 'income' ? 'text-income' : 'text-expense'}`}>
                          {tx.type === 'income' ? '+' : '-'}
                          {formatCurrency(tx.amount, preferences.currency)}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <div className="flex-row" style={{ justifyContent: 'flex-end', gap: 6 }}>
                          {tx.billImageId && (
                            <button
                              type="button"
                              className="btn btn-ghost btn-icon"
                              onClick={() => openBillModal(tx.billImageId)}
                              title="View Bill Image"
                              aria-label="View Bill Image"
                            >
                              <ImageIcon size={16} />
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-ghost btn-icon"
                            onClick={() => openEditTx(tx)}
                            title="Edit Transaction"
                            aria-label="Edit Transaction"
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-icon text-expense"
                            onClick={() => confirmDelete(tx)}
                            title="Delete Transaction"
                            aria-label="Delete Transaction"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
