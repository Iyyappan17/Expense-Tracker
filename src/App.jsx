import React, { Suspense, lazy } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import Navigation from './components/Navigation';
import TransactionForm from './components/TransactionForm';
import BillImageModal from './components/BillImageModal';
import ConfirmDialog from './components/ConfirmDialog';
import ToastContainer from './components/Toast';
import LoginPage from './pages/LoginPage';
import HomePage from './pages/HomePage';

const HistoryPage = lazy(() => import('./pages/HistoryPage'));
const ScannerPage = lazy(() => import('./pages/ScannerPage'));
const ReportPage = lazy(() => import('./pages/ReportPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));

function PageLoader() {
  return (
    <div className="empty-state">
      <span className="spinner" />
      <p>Loading...</p>
    </div>
  );
}

function AppShell() {
  const { user, activeTab } = useApp();

  if (!user) {
    return (
      <>
        <LoginPage />
        <ConfirmDialog />
        <ToastContainer />
      </>
    );
  }

  return (
    <div className="app-shell">
      <Navigation />
      <main className="main-content">
        <Suspense fallback={<PageLoader />}>
          {activeTab === 'home' && <HomePage />}
          {activeTab === 'history' && <HistoryPage />}
          {activeTab === 'scanner' && <ScannerPage />}
          {activeTab === 'report' && <ReportPage />}
          {activeTab === 'settings' && <SettingsPage />}
        </Suspense>
      </main>
      <TransactionForm />
      <BillImageModal />
      <ConfirmDialog />
      <ToastContainer />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
