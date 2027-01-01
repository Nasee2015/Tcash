import React from 'react';
import {
  Bell,
  Home,
  PieChart,
  PiggyBank,
  Receipt,
  ShoppingCart,
  SlidersHorizontal,
  StickyNote,
} from 'lucide-react';
import { NavTab } from '../types';

interface LiquidNavProps {
  activeTab: NavTab;
  onChange: (tab: NavTab) => void;
  pendingReminders: number;
}

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ size?: number }> }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'reports', label: 'Reports', icon: PieChart },
  { id: 'budget', label: 'Budget', icon: SlidersHorizontal },
  { id: 'savings', label: 'Savings', icon: PiggyBank },
  { id: 'debits', label: 'Debits', icon: Receipt },
  { id: 'purchase', label: 'Purchase', icon: ShoppingCart },
  { id: 'reminders', label: 'Reminders', icon: Bell },
  { id: 'notes', label: 'Notes', icon: StickyNote },
];

export function LiquidNav({ activeTab, onChange, pendingReminders }: LiquidNavProps) {
  return (
    <div className="liquid-nav-wrap">
      <nav className="liquid-nav" aria-label="Main navigation">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              className={`liquid-nav-item ${isActive ? 'active' : ''}`}
              onClick={() => onChange(id)}
              aria-current={isActive ? 'page' : undefined}
            >
              <Icon size={16} />
              <span>{label}</span>
              {id === 'reminders' && pendingReminders > 0 && (
                <span className="nav-badge-dot" aria-label={`${pendingReminders} pending reminders`}>
                  {pendingReminders}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
