import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatCurrency, getTodayISO } from '../utils/format';

const COLORS = ['#f26d52', '#c5a9f7', '#fcd04d', '#15803d', '#60a5fa', '#f472b6', '#fb923c', '#34d399'];

export default function ReportPage() {
  const { transactions, preferences } = useApp();
  const [period, setPeriod] = useState('monthly'); // daily | monthly | yearly
  const today = getTodayISO();
  const [selectedDate, setSelectedDate] = useState(today);
  const [selectedMonth, setSelectedMonth] = useState(today.slice(0, 7));
  const [selectedYear, setSelectedYear] = useState(today.slice(0, 4));

  const availableYears = useMemo(() => {
    const years = new Set([today.slice(0, 4)]);
    for (const tx of transactions) {
      if (tx.date) years.add(tx.date.slice(0, 4));
    }
    return Array.from(years).sort().reverse();
  }, [transactions, today]);

  const { filtered, rangeLabel, timelineData } = useMemo(() => {
    if (period === 'daily') {
      const list = transactions.filter((t) => t.date === selectedDate);
      let inc = 0;
      let exp = 0;
      list.forEach((t) => {
        if (t.type === 'income') inc += Number(t.amount) || 0;
        else exp += Number(t.amount) || 0;
      });
      return {
        filtered: list,
        rangeLabel: selectedDate,
        timelineData: [{ name: selectedDate, Income: inc, Expense: exp }],
      };
    }

    if (period === 'monthly') {
      const list = transactions.filter((t) => (t.date || '').startsWith(selectedMonth));
      const dayMap = {};
      list.forEach((t) => {
        const day = t.date.slice(8, 10);
        if (!dayMap[day]) dayMap[day] = { name: day, Income: 0, Expense: 0 };
        if (t.type === 'income') dayMap[day].Income += Number(t.amount) || 0;
        else dayMap[day].Expense += Number(t.amount) || 0;
      });
      const chart = Object.values(dayMap).sort((a, b) => a.name.localeCompare(b.name));
      return {
        filtered: list,
        rangeLabel: selectedMonth,
        timelineData: chart,
      };
    }

    // Yearly
    const list = transactions.filter((t) => (t.date || '').startsWith(selectedYear));
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthBuckets = months.map((m) => ({ name: m, Income: 0, Expense: 0 }));
    list.forEach((t) => {
      const mIdx = Number((t.date || '').slice(5, 7)) - 1;
      if (mIdx >= 0 && mIdx < 12) {
        if (t.type === 'income') monthBuckets[mIdx].Income += Number(t.amount) || 0;
        else monthBuckets[mIdx].Expense += Number(t.amount) || 0;
      }
    });
    return {
      filtered: list,
      rangeLabel: selectedYear,
      timelineData: monthBuckets,
    };
  }, [transactions, period, selectedDate, selectedMonth, selectedYear]);

  const summary = useMemo(() => {
    let income = 0;
    let expense = 0;
    const catMap = {};
    for (const tx of filtered) {
      const amt = Number(tx.amount) || 0;
      if (tx.type === 'income') {
        income += amt;
      } else {
        expense += amt;
        catMap[tx.category] = (catMap[tx.category] || 0) + amt;
      }
    }
    const categoryData = Object.entries(catMap)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    return { income, expense, net: income - expense, categoryData };
  }, [filtered]);

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Reports</h1>
          <p className="page-subtitle">Period: {rangeLabel}</p>
        </div>
      </header>

      {/* Period & Date Range Controls */}
      <section className="card mb-16">
        <div className="form-grid form-grid-2" style={{ alignItems: 'end' }}>
          <div className="form-field">
            <span className="form-label">Report Period</span>
            <div className="segmented-control" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
              {['daily', 'monthly', 'yearly'].map((p) => (
                <button
                  key={p}
                  type="button"
                  className={`segmented-btn ${period === p ? 'active' : ''}`}
                  onClick={() => setPeriod(p)}
                  style={{ textTransform: 'capitalize' }}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div className="form-field">
            {period === 'daily' && (
              <>
                <label htmlFor="rep-date" className="form-label">
                  Select Date
                </label>
                <input
                  id="rep-date"
                  type="date"
                  className="form-input"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                />
              </>
            )}
            {period === 'monthly' && (
              <>
                <label htmlFor="rep-month" className="form-label">
                  Select Month
                </label>
                <input
                  id="rep-month"
                  type="month"
                  className="form-input"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                />
              </>
            )}
            {period === 'yearly' && (
              <>
                <label htmlFor="rep-year" className="form-label">
                  Select Year
                </label>
                <select
                  id="rep-year"
                  className="form-select"
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(e.target.value)}
                >
                  {availableYears.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Summary Cards */}
      <section className="summary-grid">
        <div className="summary-card">
          <div className="summary-label text-income">Income</div>
          <div className="summary-value text-income">
            {formatCurrency(summary.income, preferences.currency)}
          </div>
        </div>
        <div className="summary-card">
          <div className="summary-label text-expense">Expense</div>
          <div className="summary-value text-expense">
            {formatCurrency(summary.expense, preferences.currency)}
          </div>
        </div>
        <div className="summary-card">
          <div className="summary-label">Net Savings</div>
          <div className="summary-value">
            {formatCurrency(summary.net, preferences.currency)}
          </div>
        </div>
      </section>

      {filtered.length === 0 ? (
        <section className="card">
          <div className="empty-state">
            <BarChart3 size={36} style={{ margin: '0 auto', opacity: 0.45 }} />
            <div className="empty-state-title">No data for {rangeLabel}</div>
            <p style={{ margin: 0, fontSize: '0.88rem' }}>
              Select another date range or add transactions to view charts.
            </p>
          </div>
        </section>
      ) : (
        <div className="form-grid" style={{ gap: 16 }}>
          {/* Income vs Expense Chart */}
          <section className="card">
            <h2 className="section-title">Income vs Expense</h2>
            <div style={{ width: '100%', height: 280 }}>
              <ResponsiveContainer>
                <BarChart data={timelineData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                  <XAxis dataKey="name" stroke="var(--text-muted)" fontSize={12} />
                  <YAxis stroke="var(--text-muted)" fontSize={12} />
                  <Tooltip
                    formatter={(value) => formatCurrency(value, preferences.currency)}
                    contentStyle={{
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border-color)',
                      borderRadius: 8,
                    }}
                  />
                  <Legend />
                  <Bar dataKey="Income" fill="#4ade80" stroke="#141414" strokeWidth={1.5} radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Expense" fill="#f26d52" stroke="#141414" strokeWidth={1.5} radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Category-wise Spending */}
          <section className="card">
            <h2 className="section-title">Category-wise Spending</h2>
            {summary.categoryData.length === 0 ? (
              <div className="empty-state" style={{ padding: '24px 12px' }}>
                <p style={{ margin: 0 }}>No expense transactions in this period.</p>
              </div>
            ) : (
              <div className="form-grid form-grid-2" style={{ alignItems: 'center' }}>
                <div style={{ width: '100%', height: 260 }}>
                  <ResponsiveContainer>
                    <PieChart>
                      <Pie
                        data={summary.categoryData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={52}
                        outerRadius={90}
                        paddingAngle={2}
                      >
                        {summary.categoryData.map((entry, idx) => (
                          <Cell key={entry.name} fill={COLORS[idx % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value) => formatCurrency(value, preferences.currency)} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {summary.categoryData.map((item, idx) => {
                    const pct = summary.expense > 0 ? Math.round((item.value / summary.expense) * 100) : 0;
                    return (
                      <div key={item.name} className="flex-between" style={{ fontSize: '0.9rem' }}>
                        <div className="flex-row">
                          <span
                            style={{
                              width: 10,
                              height: 10,
                              borderRadius: '50%',
                              background: COLORS[idx % COLORS.length],
                              flexShrink: 0,
                            }}
                          />
                          <span>{item.name}</span>
                        </div>
                        <div style={{ fontWeight: 600 }}>
                          {formatCurrency(item.value, preferences.currency)} ({pct}%)
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
