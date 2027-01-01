import React, { useMemo, useState } from 'react';
import { Check, Plus, ShoppingBag, ShoppingCart, Sparkles, Trash2 } from 'lucide-react';
import { PurchaseItem, PurchasePriority } from '../types';
import { useExpense } from '../store/ExpenseContext';
import { formatINR } from '../utils/format';
import { ModalSheet } from '../components/ModalSheet';

type FilterMode = 'all' | 'need' | 'want' | 'cart' | 'purchased';

export function PurchaseListView() {
  const {
    state,
    addPurchaseItem,
    togglePurchaseInCart,
    togglePurchasePriority,
    setAllPurchaseInCart,
    markPurchaseBought,
    addTransaction,
    deletePurchaseItem,
  } = useExpense();

  const [filter, setFilter] = useState<FilterMode>('all');
  const [modalOpen, setModalOpen] = useState(false);

  // Quick Buy modal right from Purchase List
  const [buyModal, setBuyModal] = useState<{
    item: PurchaseItem | null;
    spent: string;
    accountId: string;
  }>({ item: null, spent: '', accountId: '' });

  const [name, setName] = useState('');
  const [priority, setPriority] = useState<PurchasePriority>('need');
  const [estimatedBudget, setEstimatedBudget] = useState('');
  const [inCart, setInCart] = useState(true);

  const hide = state.hideNumbers;

  const {
    pendingItems,
    purchasedItems,
    cartItems,
    cartTotal,
    cartNeedTotal,
    cartWantTotal,
    allPendingEst,
    totalBoughtEst,
    totalBoughtSpent,
    totalSavedAfterPurchase,
  } = useMemo(() => {
    const pending: PurchaseItem[] = [];
    const bought: PurchaseItem[] = [];
    const inCartList: PurchaseItem[] = [];

    let cTotal = 0;
    let cNeed = 0;
    let cWant = 0;
    let pEst = 0;
    let bEst = 0;
    let bSpent = 0;

    for (const item of state.purchaseList) {
      if (item.purchased) {
        bought.push(item);
        bEst += item.estimatedBudget;
        bSpent += item.actualSpent ?? item.estimatedBudget;
      } else {
        pending.push(item);
        pEst += item.estimatedBudget;
        if (item.inCart) {
          inCartList.push(item);
          cTotal += item.estimatedBudget;
          if (item.priority === 'need') cNeed += item.estimatedBudget;
          else cWant += item.estimatedBudget;
        }
      }
    }

    return {
      pendingItems: pending,
      purchasedItems: bought,
      cartItems: inCartList,
      cartTotal: cTotal,
      cartNeedTotal: cNeed,
      cartWantTotal: cWant,
      allPendingEst: pEst,
      totalBoughtEst: bEst,
      totalBoughtSpent: bSpent,
      totalSavedAfterPurchase: bEst - bSpent,
    };
  }, [state.purchaseList]);

  const filteredItems = useMemo(() => {
    return state.purchaseList.filter((item) => {
      if (filter === 'purchased') return Boolean(item.purchased);
      if (item.purchased) return false;
      if (filter === 'need') return item.priority === 'need';
      if (filter === 'want') return item.priority === 'want';
      if (filter === 'cart') return item.inCart;
      return true;
    });
  }, [state.purchaseList, filter]);

  const allInCart =
    pendingItems.length > 0 && cartItems.length === pendingItems.length;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const budget = Number(estimatedBudget);
    if (!name.trim() || Number.isNaN(budget) || budget < 0) return;
    addPurchaseItem({
      name: name.trim(),
      priority,
      estimatedBudget: budget,
      inCart,
    });
    setName('');
    setEstimatedBudget('');
    setPriority('need');
    setInCart(true);
    setModalOpen(false);
  };

  const openBuySheet = (item: PurchaseItem) => {
    setBuyModal({
      item,
      spent: String(item.estimatedBudget),
      accountId: state.accounts[0]?.id ?? '',
    });
  };

  const handleBuySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!buyModal.item) return;
    const spentVal = Number(buyModal.spent);
    if (!spentVal || spentVal <= 0) return;

    const item = buyModal.item;
    const accId = buyModal.accountId || state.accounts[0]?.id;
    const nowIso = new Date().toISOString();

    if (accId) {
      addTransaction({
        accountId: accId,
        type: 'debit',
        amount: spentVal,
        category: 'Purchase',
        note: `${item.name} (${item.priority === 'need' ? 'Need' : 'Want'})`,
        date: nowIso,
      });
    }

    markPurchaseBought(item.id, spentVal, accId, nowIso);
    setBuyModal({ item: null, spent: '', accountId: '' });
  };

  const buyModalDiff = buyModal.item
    ? buyModal.item.estimatedBudget - (Number(buyModal.spent) || 0)
    : 0;

  return (
    <div className="stack-md">
      {/* Compact Header */}
      <div className="section-head" style={{ marginBottom: 0 }}>
        <div>
          <h2 className="section-title" style={{ fontSize: '0.98rem' }}>
            Purchase List
          </h2>
          <span className="section-meta">
            Need or Want · Cart · Track savings after purchase
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {pendingItems.length > 0 && filter !== 'purchased' && (
            <button
              type="button"
              className="btn-glass"
              onClick={() => setAllPurchaseInCart(!allInCart)}
            >
              {allInCart ? 'Clear Cart' : 'Cart All'}
            </button>
          )}
          <button
            type="button"
            className="btn-primary-glass"
            onClick={() => setModalOpen(true)}
          >
            <Plus size={13} />
            Add Item
          </button>
        </div>
      </div>

      {/* Filter Bar: All / Need / Want / Cart / Bought */}
      <div className="segmented-bar" style={{ marginBottom: 0 }}>
        {(
          [
            { id: 'all', label: `List (${pendingItems.length})` },
            { id: 'need', label: 'Need' },
            { id: 'want', label: 'Want' },
            { id: 'cart', label: `Cart (${cartItems.length})` },
            { id: 'purchased', label: `Bought (${purchasedItems.length})` },
          ] as { id: FilterMode; label: string }[]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`segmented-btn ${filter === tab.id ? 'active' : ''}`}
            onClick={() => setFilter(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Items List */}
      {filteredItems.length === 0 ? (
        <div className="glass-panel empty-state">
          {filter === 'purchased'
            ? 'No completed purchases yet. Buy an item from your list to see how much you saved!'
            : 'No items in this list yet. Tap "+ Add Item" to add one.'}
        </div>
      ) : filter === 'purchased' ? (
        /* ===== PURCHASED ITEMS WITH EST. / SPENT / SAVED COLUMNS ===== */
        <section className="glass-panel" style={{ padding: '10px 12px' }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1.35fr 0.72fr 0.72fr 0.8fr auto',
              gap: 6,
              padding: '0 2px 7px',
              borderBottom: '1px solid var(--hairline)',
              fontSize: '0.66rem',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
              color: 'var(--ink-muted)',
            }}
          >
            <span>Item</span>
            <span style={{ textAlign: 'right' }}>Est.</span>
            <span style={{ textAlign: 'right' }}>Spent</span>
            <span style={{ textAlign: 'right' }}>Saved</span>
            <span style={{ width: 24 }} />
          </div>

          <div className="tx-list">
            {filteredItems.map((item) => {
              const spent = item.actualSpent ?? item.estimatedBudget;
              const saved = item.estimatedBudget - spent;
              return (
                <div
                  key={item.id}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1.35fr 0.72fr 0.72fr 0.8fr auto',
                    gap: 6,
                    alignItems: 'center',
                    padding: '9px 2px',
                    borderBottom: '1px solid var(--hairline)',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <p className="tx-title">{item.name}</p>
                    <span
                      className={`pill-tag ${
                        item.priority === 'need' ? 'credit' : 'warn'
                      }`}
                      style={{ marginTop: 2 }}
                    >
                      {item.priority === 'need' ? 'Need' : 'Want'}
                    </span>
                  </div>

                  <span
                    className="tabular-nums"
                    style={{
                      textAlign: 'right',
                      fontSize: '0.76rem',
                      color: 'var(--ink-secondary)',
                      fontWeight: 600,
                    }}
                  >
                    {formatINR(item.estimatedBudget, hide)}
                  </span>

                  <span
                    className="tabular-nums"
                    style={{
                      textAlign: 'right',
                      fontSize: '0.78rem',
                      color: 'var(--ink-primary)',
                      fontWeight: 700,
                    }}
                  >
                    {formatINR(spent, hide)}
                  </span>

                  <span
                    className={`tabular-nums ${
                      saved >= 0 ? 'text-credit' : 'text-debit'
                    }`}
                    style={{
                      textAlign: 'right',
                      fontSize: '0.79rem',
                      fontWeight: 800,
                    }}
                  >
                    {hide
                      ? '₹ •••'
                      : saved > 0
                        ? `+${formatINR(saved)}`
                        : saved < 0
                          ? `-${formatINR(Math.abs(saved))}`
                          : '₹0'}
                  </span>

                  <button
                    type="button"
                    className="btn-icon-soft danger"
                    style={{ width: 24, height: 24 }}
                    aria-label={`Delete ${item.name}`}
                    onClick={() => deletePurchaseItem(item.id)}
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      ) : (
        /* ===== PENDING PURCHASE LIST ROWS ===== */
        <div className="accounts-list">
          {filteredItems.map((item) => (
            <div
              key={item.id}
              role="checkbox"
              tabIndex={0}
              aria-checked={item.inCart}
              className={`glass-card account-row-card ${
                item.priority === 'need' ? 'tint-mint' : 'tint-lavender'
              } ${item.inCart ? 'is-selected' : 'is-unselected'}`}
              onClick={() => togglePurchaseInCart(item.id)}
              onKeyDown={(e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                  e.preventDefault();
                  togglePurchaseInCart(item.id);
                }
              }}
            >
              <div className="account-left">
                <span
                  className={`glass-checkbox ${item.inCart ? 'checked' : ''}`}
                  aria-hidden="true"
                >
                  {item.inCart && <Check size={12} strokeWidth={3} />}
                </span>

                <div style={{ minWidth: 0 }}>
                  <p className="account-name">{item.name}</p>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      marginTop: 2,
                    }}
                  >
                    <button
                      type="button"
                      className={`pill-tag ${
                        item.priority === 'need' ? 'credit' : 'warn'
                      }`}
                      style={{ border: 'none', cursor: 'pointer' }}
                      title="Click to switch Need / Want"
                      onClick={(e) => {
                        e.stopPropagation();
                        togglePurchasePriority(item.id);
                      }}
                    >
                      {item.priority === 'need' ? 'Need' : 'Want'}
                    </button>
                    <span className="section-meta">
                      {item.inCart ? 'In Cart' : 'Saved'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="account-right">
                <div className="account-balance-col">
                  <span className="account-balance-label">Est. Budget</span>
                  <span
                    className={`account-balance-value tabular-nums ${
                      hide ? 'masked-blur' : ''
                    }`}
                  >
                    {formatINR(item.estimatedBudget, hide)}
                  </span>
                </div>

                <button
                  type="button"
                  className="filter-chip"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    padding: '5px 8px',
                  }}
                  title={`Buy ${item.name}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    openBuySheet(item);
                  }}
                >
                  <ShoppingBag size={11} />
                  Buy
                </button>

                <button
                  type="button"
                  className="btn-icon-soft danger"
                  style={{ width: 24, height: 24 }}
                  aria-label={`Delete ${item.name}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    deletePurchaseItem(item.id);
                  }}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Total in Cart + Saved After Purchase Summary Columns */}
      <div className="kpi-grid" style={{ marginBottom: 0 }}>
        <section className="glass-panel" style={{ padding: '12px 13px' }}>
          <div
            className="kpi-label"
            style={{ display: 'flex', alignItems: 'center', gap: 5 }}
          >
            <ShoppingCart size={12} style={{ color: '#2563eb' }} />
            Total in Cart
          </div>
          <div
            className={`kpi-value tabular-nums ${hide ? 'masked-blur' : ''}`}
          >
            {formatINR(cartTotal, hide)}
          </div>
          <div className="kpi-sub tabular-nums">
            {cartItems.length}/{pendingItems.length} in cart · Est.{' '}
            {formatINR(allPendingEst, hide)}
          </div>
          <div className="kpi-sub tabular-nums" style={{ marginTop: 2 }}>
            <span className="text-credit">Need {formatINR(cartNeedTotal, hide)}</span>
            {' · '}
            <span style={{ color: '#b45309' }}>Want {formatINR(cartWantTotal, hide)}</span>
          </div>
        </section>

        <section
          className={`glass-panel ${
            totalSavedAfterPurchase >= 0 ? 'tint-mint' : 'tint-rose'
          }`}
          style={{ padding: '12px 13px', cursor: 'pointer' }}
          onClick={() => setFilter('purchased')}
          title="View purchased items savings breakdown"
        >
          <div
            className="kpi-label"
            style={{ display: 'flex', alignItems: 'center', gap: 5 }}
          >
            <Sparkles size={12} style={{ color: '#059669' }} />
            Saved After Purchase
          </div>
          <div
            className={`kpi-value tabular-nums ${
              totalSavedAfterPurchase >= 0 ? 'text-credit' : 'text-debit'
            }`}
          >
            {hide
              ? '₹ •••••'
              : totalSavedAfterPurchase > 0
                ? `+${formatINR(totalSavedAfterPurchase)}`
                : totalSavedAfterPurchase < 0
                  ? `-${formatINR(Math.abs(totalSavedAfterPurchase))}`
                  : '₹0'}
          </div>
          <div className="kpi-sub tabular-nums">
            Est. {formatINR(totalBoughtEst, hide)} · Spent{' '}
            {formatINR(totalBoughtSpent, hide)}
          </div>
          <div className="kpi-sub">
            {purchasedItems.length} bought · Tap to view
          </div>
        </section>
      </div>

      {/* Add Purchase Item Modal */}
      <ModalSheet
        open={modalOpen}
        title="Add Purchase Item"
        onClose={() => setModalOpen(false)}
      >
        <form className="form-stack" onSubmit={handleAdd}>
          <div className="field-group">
            <label className="field-label" htmlFor="pur-name">
              Item Name
            </label>
            <input
              id="pur-name"
              className="glass-input"
              placeholder="e.g. Shoes, Groceries, Headphones"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              autoFocus
            />
          </div>

          <div className="field-group">
            <span className="field-label">Need or Want</span>
            <div className="segmented-bar" style={{ marginBottom: 0 }}>
              <button
                type="button"
                className={`segmented-btn ${priority === 'need' ? 'active' : ''}`}
                onClick={() => setPriority('need')}
              >
                Need
              </button>
              <button
                type="button"
                className={`segmented-btn ${priority === 'want' ? 'active' : ''}`}
                onClick={() => setPriority('want')}
              >
                Want
              </button>
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="pur-budget">
              Estimate Budget (₹)
            </label>
            <input
              id="pur-budget"
              className="glass-input tabular-nums"
              type="number"
              min="0"
              step="any"
              placeholder="1500"
              value={estimatedBudget}
              onChange={(e) => setEstimatedBudget(e.target.value)}
              required
            />
          </div>

          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: '0.8rem',
              fontWeight: 600,
              color: 'var(--ink-secondary)',
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={inCart}
              onChange={(e) => setInCart(e.target.checked)}
            />
            Add to Cart immediately
          </label>

          <button
            type="submit"
            className="btn-primary-glass"
            style={{ padding: '11px 16px' }}
          >
            Save to Purchase List
          </button>
        </form>
      </ModalSheet>

      {/* Buy Item & Track Savings Modal */}
      <ModalSheet
        open={buyModal.item !== null}
        title="Record Purchase & Savings"
        onClose={() => setBuyModal({ item: null, spent: '', accountId: '' })}
      >
        {buyModal.item && (
          <form className="form-stack" onSubmit={handleBuySubmit}>
            <div className="section-meta">
              <strong>{buyModal.item.name}</strong> · Est. Budget{' '}
              <strong>{formatINR(buyModal.item.estimatedBudget)}</strong>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="buy-acc">
                Pay from Account
              </label>
              <select
                id="buy-acc"
                className="glass-select"
                value={buyModal.accountId}
                onChange={(e) =>
                  setBuyModal((prev) => ({ ...prev, accountId: e.target.value }))
                }
                required
              >
                {state.accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="buy-spent">
                Actual Amount Spent (₹)
              </label>
              <input
                id="buy-spent"
                className="glass-input tabular-nums"
                style={{ fontSize: '1.1rem', fontWeight: 700 }}
                type="number"
                min="1"
                step="any"
                value={buyModal.spent}
                onChange={(e) =>
                  setBuyModal((prev) => ({ ...prev, spent: e.target.value }))
                }
                required
                autoFocus
              />
            </div>

            <div
              className={`glass-card ${buyModalDiff >= 0 ? 'tint-mint' : 'tint-rose'}`}
              style={{
                padding: '8px 11px',
                borderRadius: 12,
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '0.78rem',
                fontWeight: 700,
              }}
            >
              <span>{buyModalDiff >= 0 ? 'You Save:' : 'Over Budget:'}</span>
              <span
                className={`tabular-nums ${
                  buyModalDiff >= 0 ? 'text-credit' : 'text-debit'
                }`}
              >
                {buyModalDiff >= 0
                  ? `+${formatINR(buyModalDiff)}`
                  : `-${formatINR(Math.abs(buyModalDiff))}`}
              </span>
            </div>

            <button
              type="submit"
              className="btn-expense"
              style={{ width: '100%', padding: '11px 14px' }}
            >
              Confirm Purchase &amp; Debit Account
            </button>
          </form>
        )}
      </ModalSheet>
    </div>
  );
}
