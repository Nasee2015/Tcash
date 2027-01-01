import { useState } from 'react';
import { Cloud, CloudOff, LogOut, RotateCcw, Wallet } from 'lucide-react';
import { NavTab, TransactionType } from './types';
import { ExpenseProvider, useExpense } from './store/ExpenseContext';
import { isSupabaseConfigured } from './lib/supabase';
import { AuthView } from './components/AuthView';
import { LiquidNav } from './components/LiquidNav';
import { AddAccountModal } from './components/AddAccountModal';
import { AddTransactionModal } from './components/AddTransactionModal';
import { HomeView } from './views/HomeView';
import { ReportsView } from './views/ReportsView';
import { BudgetView } from './views/BudgetView';
import { SavingsView } from './views/SavingsView';
import { DebitsView } from './views/DebitsView';
import { PurchaseListView } from './views/PurchaseListView';
import { RemindersView } from './views/RemindersView';
import { NotesView } from './views/NotesView';

function AppShell() {
  const {
    state,
    user,
    authLoading,
    syncStatus,
    syncError,
    signOut,
    resetDemoData,
  } = useExpense();
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [addAccountOpen, setAddAccountOpen] = useState(false);
  const [txModalState, setTxModalState] = useState<{
    open: boolean;
    type: TransactionType;
  }>({ open: false, type: 'debit' });

  if (isSupabaseConfigured && authLoading) {
    return (
      <div
        className="app-shell"
        style={{ display: 'grid', placeItems: 'center', padding: 20 }}
      >
        <div className="ambient-canvas" aria-hidden="true" />
        <div className="glass-panel" style={{ padding: '18px 24px', fontSize: '0.86rem', fontWeight: 600 }}>
          Connecting to Supabase...
        </div>
      </div>
    );
  }

  if (isSupabaseConfigured && !user) {
    return <AuthView />;
  }

  const pendingReminders = state.reminders.filter((r) => !r.completed).length;

  return (
    <div className="app-shell">
      <div className="ambient-canvas" aria-hidden="true">
        <div className="ambient-orb orb-1" />
        <div className="ambient-orb orb-2" />
        <div className="ambient-orb orb-3" />
        <div className="ambient-orb orb-4" />
      </div>

      <main className="app-container">
        <header className="top-header">
          <div className="brand-group">
            <div className="brand-mark">
              <Wallet size={16} />
            </div>
            <h1 className="brand-title">Tcash</h1>
          </div>

          <div className="header-actions">
            {isSupabaseConfigured && (
              <span
                className={`pill-tag ${
                  syncStatus === 'error'
                    ? 'debit'
                    : syncStatus === 'synced'
                      ? 'credit'
                      : 'info'
                }`}
                title={syncError || user?.email || 'Supabase Cloud Sync'}
              >
                {syncStatus === 'error' ? (
                  <CloudOff size={11} />
                ) : (
                  <Cloud size={11} />
                )}
                {syncStatus === 'syncing'
                  ? 'Syncing'
                  : syncStatus === 'loading'
                    ? 'Loading'
                    : syncStatus === 'error'
                      ? 'Sync Err'
                      : 'Synced'}
              </span>
            )}

            <button
              type="button"
              className="btn-icon-soft"
              title="Reset sample data"
              aria-label="Reset sample data"
              onClick={resetDemoData}
            >
              <RotateCcw size={13} />
            </button>

            {isSupabaseConfigured && user && (
              <button
                type="button"
                className="btn-icon-soft"
                title={`Sign out (${user.email})`}
                aria-label="Sign out"
                onClick={signOut}
              >
                <LogOut size={13} />
              </button>
            )}
          </div>
        </header>

        {syncError && (
          <div
            className="glass-card tint-rose"
            style={{
              padding: '8px 11px',
              marginBottom: 10,
              fontSize: '0.75rem',
              fontWeight: 600,
              color: 'var(--debit)',
            }}
          >
            Supabase sync notice: {syncError}
          </div>
        )}

        {activeTab === 'home' && (
          <HomeView
            onOpenAddAccount={() => setAddAccountOpen(true)}
            onOpenAddTransaction={(type) => setTxModalState({ open: true, type })}
            onNavigateReports={() => setActiveTab('reports')}
          />
        )}
        {activeTab === 'reports' && <ReportsView />}
        {activeTab === 'budget' && <BudgetView />}
        {activeTab === 'savings' && <SavingsView />}
        {activeTab === 'debits' && <DebitsView />}
        {activeTab === 'purchase' && <PurchaseListView />}
        {activeTab === 'reminders' && <RemindersView />}
        {activeTab === 'notes' && <NotesView />}
      </main>

      <LiquidNav
        activeTab={activeTab}
        onChange={(tab) => {
          setActiveTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        pendingReminders={pendingReminders}
      />

      <AddAccountModal
        open={addAccountOpen}
        onClose={() => setAddAccountOpen(false)}
      />

      <AddTransactionModal
        open={txModalState.open}
        initialType={txModalState.type}
        onClose={() => setTxModalState((prev) => ({ ...prev, open: false }))}
      />
    </div>
  );
}

export default function App() {
  return (
    <ExpenseProvider>
      <AppShell />
    </ExpenseProvider>
  );
}
