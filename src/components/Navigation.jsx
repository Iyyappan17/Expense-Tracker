import React from 'react';
import { Home, History, ScanLine, BarChart3, Settings } from 'lucide-react';
import { useApp } from '../context/AppContext';

const ITEMS = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'history', label: 'History', icon: History },
  { id: 'scanner', label: 'Scanner', icon: ScanLine },
  { id: 'report', label: 'Report', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function Navigation() {
  const { activeTab, navigateTo, user, profileImage } = useApp();
  const initial = (user?.username || 'U').charAt(0).toUpperCase();

  return (
    <>
      {/* Mobile Top Brand Header */}
      <header className="mobile-topbar">
        <div className="mobile-topbar-brand">
          <img
            src="/logo.jpg"
            alt="Expense Tracker logo"
            className="app-logo"
            style={{ width: 38, height: 38, borderRadius: 10 }}
          />
          <span className="mobile-topbar-title">Expense Tracker</span>
        </div>
        <button
          type="button"
          className="avatar"
          onClick={() => navigateTo('settings')}
          aria-label="Profile Settings"
          style={{ padding: 0, cursor: 'pointer' }}
        >
          {profileImage ? <img src={profileImage} alt={user?.username} /> : initial}
        </button>
      </header>

      {/* Desktop & Tablet Sidebar */}
      <aside className="sidebar-nav" aria-label="Main Navigation">
        <div className="sidebar-brand">
          <img
            src="/logo.jpg"
            alt="Expense Tracker logo"
            className="app-logo"
            style={{ width: 84, height: 84, borderRadius: 18 }}
          />
          <span className="sidebar-brand-text">
            Expense
            <br />
            Tracker
          </span>
        </div>

        <nav className="sidebar-links">
          {ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`sidebar-item ${isActive ? 'active' : ''}`}
                onClick={() => navigateTo(item.id)}
                aria-current={isActive ? 'page' : undefined}
              >
                <Icon size={20} strokeWidth={2.2} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-user">
          <div className="avatar">
            {profileImage ? <img src={profileImage} alt={user?.username} /> : initial}
          </div>
          <div style={{ minWidth: 0 }}>
            <div
              style={{
                fontWeight: 700,
                fontSize: '0.92rem',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {user?.username}
            </div>
            {user?.email && (
              <div
                style={{
                  fontSize: '0.75rem',
                  color: 'var(--text-muted)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {user.email}
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Mobile Bottom Navigation */}
      <nav className="bottom-nav" aria-label="Mobile Navigation">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`bottom-nav-item ${isActive ? 'active' : ''}`}
              onClick={() => navigateTo(item.id)}
              aria-current={isActive ? 'page' : undefined}
            >
              <Icon size={20} strokeWidth={2.2} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
