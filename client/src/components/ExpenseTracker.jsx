import React, { useState, useEffect } from 'react';
import {
  Trash2,
  Receipt,
  Smartphone,
  RefreshCw,
  CheckCircle,
  Plus,
  Radio,
  Sparkles,
  Inbox,
  AlertCircle,
  Zap,
} from 'lucide-react';
import { playPop, playSuccess, playAlert } from '../utils/soundEffects.js';
import {
  readDeviceSMSExpenses,
  hasSMSPermission,
  requestSMSPermission,
  isNativeAndroid,
} from '../utils/smsReader.js';

const CATEGORIES = [
  { value: 'Food', label: '🍔 Food & Dining', color: 'bg-amber-100 text-amber-800 border-amber-200' },
  { value: 'Travel', label: '🚗 Travel & Commute', color: 'bg-sky-100 text-sky-800 border-sky-200' },
  { value: 'Entertainment', label: '🎬 Entertainment', color: 'bg-purple-100 text-purple-800 border-purple-200' },
  { value: 'Work', label: '💼 Work & Office', color: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  { value: 'Shopping', label: '🛍️ Shopping', color: 'bg-pink-100 text-pink-800 border-pink-200' },
  { value: 'Health', label: '💊 Health & Fitness', color: 'bg-rose-100 text-rose-800 border-rose-200' },
  { value: 'Bills', label: '⚡ Bills & Utilities', color: 'bg-orange-100 text-orange-800 border-orange-200' },
  { value: 'Other', label: '📦 Other', color: 'bg-slate-100 text-slate-700 border-slate-200' },
];

function getCategoryColor(category = '') {
  const match = CATEGORIES.find(
    (c) => c.value.toLowerCase() === category.toLowerCase()
  );
  return match ? match.color : 'bg-slate-100 text-slate-700 border-slate-200';
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  try {
    const today = new Date().toISOString().split('T')[0];
    if (dateStr === today) return 'Today';

    const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
    if (dateStr === yesterday) return 'Yesterday';

    const parts = dateStr.split('-');
    if (parts.length === 3) {
      const d = new Date(parts[0], parts[1] - 1, parts[2]);
      return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    }
    return dateStr;
  } catch (e) {
    return dateStr;
  }
}

export default function ExpenseTracker({ expensesData, refresh, currencySymbol = '$' }) {
  // SMS scanning states
  const [isScanningSMS, setIsScanningSMS] = useState(false);
  const [smsStatus, setSmsStatus] = useState(null);
  const [hasPermission, setHasPermission] = useState(true);
  const [isNative, setIsNative] = useState(false);

  // Manual fallback toggle
  const [showManualAdd, setShowManualAdd] = useState(false);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Food');
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const expenses = expensesData?.expenses || [];
  const summary = expensesData?.summary || {};
  const monthlyTotal = Number(summary.monthlyExpenseTotal ?? expensesData?.monthlyExpenseTotal ?? 0);
  const categoryTotals = summary.categoryTotals || expensesData?.categoryTotals || [];
  const topCategory = categoryTotals.length > 0 ? categoryTotals[0] : null;

  useEffect(() => {
    setIsNative(isNativeAndroid());
    hasSMSPermission().then(setHasPermission);
  }, []);

  // Automated SMS Expense Sync Handler
  const handleSyncSMS = async () => {
    playPop();
    setIsScanningSMS(true);
    setSmsStatus('Scanning bank SMS messages...');

    try {
      const permitted = await requestSMSPermission();
      setHasPermission(permitted);

      const parsedExpenses = await readDeviceSMSExpenses({
        maxCount: 40,
        filterDebitsOnly: true,
      });

      if (!parsedExpenses || parsedExpenses.length === 0) {
        setSmsStatus('No new debit SMS found.');
        setIsScanningSMS(false);
        return;
      }

      setSmsStatus(`Syncing ${parsedExpenses.length} detected expense(s)...`);

      // Post each detected SMS expense to the backend database
      let addedCount = 0;
      for (const item of parsedExpenses) {
        // Prevent duplicate titles on same day
        const exists = expenses.some(
          (e) =>
            e.expense_date === item.expense_date &&
            Math.abs(Number(e.amount) - Number(item.amount)) < 0.01 &&
            e.title.toLowerCase() === item.title.toLowerCase()
        );

        if (!exists) {
          try {
            await fetch('/api/expenses', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                title: item.title,
                amount: item.amount,
                category: item.category,
                expense_date: item.expense_date,
                notes: item.notes || `Auto-read from SMS (${item.sender || 'Bank'})`,
              }),
            });
            addedCount++;
          } catch (err) {
            console.error('Failed to save parsed expense:', err);
          }
        }
      }

      playSuccess();
      setSmsStatus(
        addedCount > 0
          ? `Synced ${addedCount} new expense${addedCount > 1 ? 's' : ''} from SMS!`
          : `All ${parsedExpenses.length} SMS transactions already synced.`
      );

      if (refresh) refresh();
    } catch (err) {
      console.error('SMS scan failed:', err);
      setSmsStatus('Failed to read SMS.');
      playAlert();
    } finally {
      setIsScanningSMS(false);
      setTimeout(() => setSmsStatus(null), 4000);
    }
  };

  const handleManualLog = async (e) => {
    e.preventDefault();
    if (!title.trim() || !amount) return;

    playPop();
    setSubmitting(true);

    try {
      const res = await fetch('/api/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          amount: parseFloat(amount),
          category,
          expense_date: date,
        }),
      });

      if (res.ok) {
        playSuccess();
        setTitle('');
        setAmount('');
        setShowManualAdd(false);
        if (refresh) refresh();
      }
    } catch (err) {
      console.error('Failed to log expense:', err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteExpense = async (id) => {
    playPop();
    setDeletingId(id);

    try {
      const res = await fetch(`/api/expenses/${id}`, {
        method: 'DELETE',
      });

      if (res.ok) {
        playSuccess();
        if (refresh) refresh();
      }
    } catch (err) {
      console.error('Failed to delete expense:', err);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0 space-y-2.5">
      {/* 1. Compact Summary Strip */}
      <div className="bg-gradient-to-r from-violet-600 to-indigo-600 text-white rounded-xl p-2.5 flex items-center justify-between shadow-2xs shrink-0">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-violet-100 block">
            This Month's Expenses
          </span>
          <div className="flex items-baseline gap-1 mt-0.5">
            <span className="text-lg font-black tracking-tight text-white">
              {currencySymbol}{monthlyTotal.toFixed(2)}
            </span>
            <span className="text-[10px] text-violet-200">
              ({expenses.length} tracked)
            </span>
          </div>
        </div>

        <div className="text-right">
          <span className="text-[10px] font-bold uppercase tracking-wider text-violet-100 block">
            Top Category
          </span>
          <span className="text-xs font-black text-white bg-white/20 px-2 py-0.5 rounded-full inline-block mt-0.5">
            {topCategory
              ? `${topCategory.category} (${currencySymbol}${Number(topCategory.total).toFixed(0)})`
              : 'None yet'}
          </span>
        </div>
      </div>

      {/* 2. Automated SMS Sync Action Bar */}
      <div className="bg-gradient-to-b from-white to-slate-50 border border-indigo-100 rounded-xl p-2.5 shadow-2xs shrink-0 space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 min-w-0">
            <div className="w-6 h-6 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
              <Smartphone className="w-3.5 h-3.5 animate-pulse" />
            </div>
            <div className="min-w-0">
              <h3 className="text-xs font-black text-slate-900 tracking-tight flex items-center gap-1">
                <span>Android SMS Expense Sync</span>
                <span className="text-[9px] font-bold px-1.5 py-0.2 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                  {isNative ? 'Native' : 'Auto'}
                </span>
              </h3>
              <p className="text-[10px] text-slate-500 truncate">
                Reads bank & UPI debit SMS directly into expenses
              </p>
            </div>
          </div>

          <button
            onClick={() => setShowManualAdd(!showManualAdd)}
            className="text-[10px] font-bold text-indigo-600 hover:text-indigo-800 px-1.5 py-1 rounded-md hover:bg-indigo-50 transition-colors shrink-0"
          >
            {showManualAdd ? 'Hide Manual' : '+ Manual'}
          </button>
        </div>

        {/* Primary Action Button: Read / Sync SMS */}
        <button
          onClick={handleSyncSMS}
          disabled={isScanningSMS}
          className="w-full py-2 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 active:scale-[0.99] text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-xs transition-all disabled:opacity-75"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isScanningSMS ? 'animate-spin' : ''}`} />
          <span>{isScanningSMS ? 'Reading SMS Inbox...' : '⚡ Scan & Sync SMS Expenses'}</span>
        </button>

        {smsStatus && (
          <div className="text-[10.5px] font-bold text-center px-2 py-1 rounded-md bg-indigo-50 border border-indigo-100 text-indigo-700 animate-fade-in">
            {smsStatus}
          </div>
        )}
      </div>

      {/* 3. Optional Manual Add Drawer */}
      {showManualAdd && (
        <form
          onSubmit={handleManualLog}
          className="bg-slate-50/90 border border-slate-200/80 rounded-xl p-2 space-y-1.5 shadow-2xs shrink-0 animate-fade-in"
        >
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              required
              placeholder="Title (e.g. Swiggy, Uber, Groceries)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="flex-1 min-w-0 text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-medium text-slate-900 focus:outline-none focus:ring-1 focus:ring-indigo-500 placeholder-slate-400"
            />
            <div className="relative w-24 shrink-0">
              <span className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400 text-xs font-bold">
                {currencySymbol}
              </span>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full text-xs pl-5 pr-2 py-1.5 rounded-lg border border-slate-200 bg-white font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-indigo-500 placeholder-slate-400"
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="flex-1 min-w-0 text-xs px-2 py-1.5 rounded-lg border border-slate-200 bg-white font-medium text-slate-900 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            >
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>

            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-28 shrink-0 text-xs px-2 py-1.5 rounded-lg border border-slate-200 bg-white font-medium text-slate-900 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />

            <button
              type="submit"
              disabled={submitting}
              className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white font-bold text-xs rounded-lg flex items-center gap-1 transition-all shadow-2xs shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{submitting ? '...' : 'Add'}</span>
            </button>
          </div>
        </form>
      )}

      {/* 4. Internal Scrollable List of Logged & SMS Auto-Read Expenses */}
      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1 space-y-1.5">
        {expenses.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center py-8 text-center text-slate-500">
            <Smartphone className="w-8 h-8 text-indigo-400 mx-auto mb-2 animate-bounce" />
            <p className="font-bold text-xs text-slate-800">No expenses synced yet</p>
            <p className="text-[11px] text-slate-400 mt-0.5 max-w-xs">
              Tap <strong>"⚡ Scan & Sync SMS Expenses"</strong> to instantly read your banking and UPI transactions from SMS.
            </p>
          </div>
        ) : (
          expenses.map((item) => {
            const isDeleting = deletingId === item.id;
            const badgeClass = getCategoryColor(item.category);
            const isSmsSource = item.notes && item.notes.toLowerCase().includes('sms');

            return (
              <div
                key={item.id}
                className="bg-white/95 hover:bg-white border border-slate-200/80 rounded-xl px-2.5 py-2 flex items-center justify-between gap-2 shadow-2xs transition-all duration-150 group"
              >
                {/* Left: Category Badge, Title, Date, SMS tag */}
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md border shrink-0 ${badgeClass}`}
                  >
                    {item.category || 'Other'}
                  </span>

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-xs text-slate-900 truncate">
                        {item.title}
                      </span>
                      {isSmsSource && (
                        <span className="text-[9px] font-black text-indigo-700 bg-indigo-50 border border-indigo-200 px-1 py-0.2 rounded shrink-0">
                          SMS
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-slate-400 block">
                      {formatDate(item.expense_date)}
                    </span>
                  </div>
                </div>

                {/* Right: Amount & Delete Button */}
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-black text-xs text-slate-900">
                    {currencySymbol}{Number(item.amount || 0).toFixed(2)}
                  </span>

                  <button
                    onClick={() => handleDeleteExpense(item.id)}
                    disabled={isDeleting}
                    title="Delete expense"
                    className="p-1 text-slate-300 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors active:scale-90"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
