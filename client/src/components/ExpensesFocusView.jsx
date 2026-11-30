import React, { useState, useMemo, useEffect } from 'react';
import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import {
  ArrowLeft,
  BarChart2,
  PieChart as PieIcon,
  Plus,
  Trash2,
  Receipt,
  Calendar,
  Filter,
  X,
  Sparkles,
  TrendingUp,
  Layers,
  Smartphone,
  RefreshCw,
} from 'lucide-react';
import { playPop, playSuccess, playAlert } from '../utils/soundEffects.js';
import {
  readDeviceSMSExpenses,
  requestSMSPermission,
  isNativeAndroid,
} from '../utils/smsReader.js';

const CATEGORY_CONFIG = [
  { value: 'Entertainment', label: 'Entertainment', emoji: '🎬', color: '#9333ea', badge: 'bg-purple-100 text-purple-800 border-purple-200' },
  { value: 'Work', label: 'Work & Office', emoji: '💼', color: '#059669', badge: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  { value: 'Food', label: 'Food & Dining', emoji: '🍔', color: '#f59e0b', badge: 'bg-amber-100 text-amber-800 border-amber-200' },
  { value: 'Travel', label: 'Travel & Commute', emoji: '🚗', color: '#0284c7', badge: 'bg-sky-100 text-sky-800 border-sky-200' },
  { value: 'Shopping', label: 'Shopping', emoji: '🛍️', color: '#ec4899', badge: 'bg-pink-100 text-pink-800 border-pink-200' },
  { value: 'Health', label: 'Health & Fitness', emoji: '💊', color: '#e11d48', badge: 'bg-rose-100 text-rose-800 border-rose-200' },
  { value: 'Bills', label: 'Bills & Utilities', emoji: '⚡', color: '#ea580c', badge: 'bg-orange-100 text-orange-800 border-orange-200' },
  { value: 'Other', label: 'Other', emoji: '📦', color: '#64748b', badge: 'bg-slate-100 text-slate-700 border-slate-200' },
];

function getCategoryConfig(category = '') {
  const norm = normalizeCategory(category);
  return CATEGORY_CONFIG.find((c) => c.value === norm) || CATEGORY_CONFIG[CATEGORY_CONFIG.length - 1];
}

function normalizeCategory(catStr = '') {
  const lower = (catStr || '').trim().toLowerCase();
  if (lower.includes('food') || lower.includes('dining')) return 'Food';
  if (lower.includes('travel') || lower.includes('commute')) return 'Travel';
  if (lower.includes('entertainment') || lower.includes('music') || lower.includes('video')) return 'Entertainment';
  if (lower.includes('work') || lower.includes('productiv') || lower.includes('cloud') || lower.includes('ai') || lower.includes('software')) return 'Work';
  if (lower.includes('shopping') || lower.includes('delivery')) return 'Shopping';
  if (lower.includes('health') || lower.includes('fitness')) return 'Health';
  if (lower.includes('bill') || lower.includes('utilit')) return 'Bills';
  return 'Other';
}

function getMonthlyCost(sub) {
  const cost = Number(sub.cost ?? sub.amount ?? 0) || 0;
  const cycle = (sub.billing_cycle || 'monthly').toLowerCase();
  if (cycle === 'weekly') return cost * 4.3333;
  if (cycle === 'quarterly') return cost / 3;
  if (cycle === 'yearly' || cycle === 'annual') return cost / 12;
  return cost;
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

export default function ExpensesFocusView({
  expensesData,
  subscriptions = [],
  refresh,
  onBack,
  currencySymbol = '$',
}) {
  const [chartType, setChartType] = useState('bar'); // 'bar' | 'donut'
  const [dataSource, setDataSource] = useState('expenses'); // 'expenses' | 'recurring' | 'combined'
  const [selectedCategory, setSelectedCategory] = useState('all');

  // Inline Quick-Add form state
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Food');
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  // SMS auto-sync state
  const [isScanningSMS, setIsScanningSMS] = useState(false);
  const [smsStatus, setSmsStatus] = useState(null);
  const [showManualAdd, setShowManualAdd] = useState(false);

  // Subscriptions cache if not passed from parent
  const [subscriptionsList, setSubscriptionsList] = useState(subscriptions || []);

  useEffect(() => {
    if (subscriptions && subscriptions.length > 0) {
      setSubscriptionsList(subscriptions);
    } else {
      fetch('/api/subscriptions')
        .then((r) => r.json())
        .then((data) => {
          if (Array.isArray(data)) setSubscriptionsList(data);
        })
        .catch(() => {});
    }
  }, [subscriptions]);

  const expenses = expensesData?.expenses || [];

  // Compute category totals based on selected dataSource
  const { chartData, categoryTotalsMap, totalDisplayAmount } = useMemo(() => {
    const totals = {};
    CATEGORY_CONFIG.forEach((c) => {
      totals[c.value] = 0;
    });

    // 1. Add Daily Expenses
    if (dataSource === 'expenses' || dataSource === 'combined') {
      expenses.forEach((item) => {
        const amt = Number(item.amount) || 0;
        const normCat = normalizeCategory(item.category);
        totals[normCat] = (totals[normCat] || 0) + amt;
      });
    }

    // 2. Add Recurring Subscriptions & Bills
    if (dataSource === 'recurring' || dataSource === 'combined') {
      subscriptionsList.forEach((sub) => {
        const amt = getMonthlyCost(sub);
        const normCat = normalizeCategory(sub.category);
        totals[normCat] = (totals[normCat] || 0) + amt;
      });
    }

    const totalSum = Object.values(totals).reduce((acc, v) => acc + v, 0);

    const data = CATEGORY_CONFIG.map((c) => ({
      name: c.value,
      label: c.label,
      emoji: c.emoji,
      amount: Number((totals[c.value] || 0).toFixed(2)),
      color: c.color,
      badge: c.badge,
    }));

    return {
      chartData: data,
      categoryTotalsMap: totals,
      totalDisplayAmount: totalSum,
    };
  }, [expenses, subscriptionsList, dataSource]);

  // Filtered expenses list
  const filteredExpenses = useMemo(() => {
    if (selectedCategory === 'all') return expenses;
    return expenses.filter(
      (e) => normalizeCategory(e.category).toLowerCase() === selectedCategory.toLowerCase()
    );
  }, [expenses, selectedCategory]);

  const handleAddExpense = async (e) => {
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
        if (refresh) refresh();
      }
    } catch (err) {
      console.error('Failed to log expense:', err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteExpense = async (id) => {
    playAlert();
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

  const handleCategoryFilter = (cat) => {
    playPop();
    setSelectedCategory((prev) => (prev === cat ? 'all' : cat));
  };

  const handleSyncSMS = async () => {
    playPop();
    setIsScanningSMS(true);
    setSmsStatus('Reading SMS...');

    try {
      await requestSMSPermission();
      const parsed = await readDeviceSMSExpenses({ maxCount: 40 });

      if (!parsed || parsed.length === 0) {
        setSmsStatus('No debit SMS found.');
        return;
      }

      setSmsStatus(`Syncing ${parsed.length} SMS transactions...`);
      let added = 0;

      for (const item of parsed) {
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
            added++;
          } catch (err) {
            console.error('Error saving SMS item:', err);
          }
        }
      }

      playSuccess();
      setSmsStatus(added > 0 ? `Synced ${added} new expense(s)!` : 'All SMS synced.');
      if (refresh) refresh();
    } catch (err) {
      console.error('Failed to sync SMS:', err);
      setSmsStatus('SMS scan failed.');
      playAlert();
    } finally {
      setIsScanningSMS(false);
      setTimeout(() => setSmsStatus(null), 4000);
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden px-4 py-2 text-slate-900">
      {/* 1. Header Navigation Bar */}
      <div className="shrink-0 flex items-center justify-between pb-2 mb-2 border-b border-white/70">
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              playPop();
              if (onBack) onBack();
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white/90 hover:bg-white text-slate-700 hover:text-indigo-600 border border-slate-200/80 shadow-2xs transition-all active:scale-95"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Subscriptions</span>
          </button>

          <div className="flex items-center gap-2">
            <h1 className="text-sm sm:text-base font-black text-slate-900 tracking-tight">
              Expenses Focus Mode
            </h1>
            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-violet-700 bg-violet-50 border border-violet-200/70 px-2 py-0.5 rounded-full">
              <Sparkles className="w-3 h-3 text-violet-500" /> Active View
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500 hidden sm:inline font-medium">
            {dataSource === 'expenses'
              ? "This Month's Daily Expenses:"
              : dataSource === 'recurring'
              ? 'Monthly Subscriptions & Bills:'
              : 'Total Combined Spend:'}
          </span>
          <span className="text-sm font-black text-violet-700 bg-white/90 border border-violet-200 px-2.5 py-0.5 rounded-xl shadow-2xs">
            ${totalDisplayAmount.toFixed(2)}
          </span>
        </div>
      </div>

      {/* 2. Main 3-Column Bento Grid (Clean 5-3-4 Split) */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3 overflow-hidden">
        {/* ============================================================ */}
        {/* LEFT COLUMN (lg:col-span-5 flex flex-col min-h-0 — Graph) */}
        {/* ============================================================ */}
        <div className="lg:col-span-5 flex flex-col min-h-0 bg-white/85 backdrop-blur-md border border-white/80 shadow-sm rounded-2xl p-3 flex flex-col justify-between overflow-hidden">
          {/* Top Title & Source Toggle */}
          <div className="shrink-0 space-y-1 mb-1">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                  {dataSource === 'expenses'
                    ? 'Daily Expenses'
                    : dataSource === 'recurring'
                    ? 'Recurring Monthly'
                    : 'Combined Expenditure'}
                </span>
                <span className="text-xl font-black text-slate-900 tracking-tight block">
                  {currencySymbol}{totalDisplayAmount.toFixed(2)}
                </span>
              </div>

              {/* Chart Type Toggle: Bar vs Donut */}
              <div className="flex items-center bg-slate-100/90 p-0.5 rounded-xl border border-slate-200/60 shadow-2xs">
                <button
                  type="button"
                  onClick={() => {
                    playPop();
                    setChartType('bar');
                  }}
                  title="View as Bar Chart"
                  className={`p-1.5 rounded-lg text-xs font-bold transition-all ${
                    chartType === 'bar'
                      ? 'bg-white text-indigo-600 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <BarChart2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playPop();
                    setChartType('donut');
                  }}
                  title="View as Donut Chart"
                  className={`p-1.5 rounded-lg text-xs font-bold transition-all ${
                    chartType === 'donut'
                      ? 'bg-white text-indigo-600 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <PieIcon className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Quick Source Toggle: Expenses Only vs Subscriptions & Bills vs Combined */}
            <div className="flex items-center bg-slate-100/90 p-0.5 rounded-lg border border-slate-200/60 shadow-2xs text-[10px] font-bold">
              <button
                type="button"
                onClick={() => {
                  playPop();
                  setDataSource('expenses');
                }}
                className={`flex-1 py-0.5 rounded-md transition-all text-center ${
                  dataSource === 'expenses'
                    ? 'bg-white text-violet-700 shadow-2xs font-black'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                Expenses
              </button>
              <button
                type="button"
                onClick={() => {
                  playPop();
                  setDataSource('recurring');
                }}
                className={`flex-1 py-0.5 rounded-md transition-all text-center ${
                  dataSource === 'recurring'
                    ? 'bg-white text-indigo-700 shadow-2xs font-black'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                Subscriptions & Bills
              </button>
              <button
                type="button"
                onClick={() => {
                  playPop();
                  setDataSource('combined');
                }}
                className={`flex-1 py-0.5 rounded-md transition-all text-center ${
                  dataSource === 'combined'
                    ? 'bg-white text-emerald-700 shadow-2xs font-black'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                Combined
              </button>
            </div>
          </div>

          {/* Explicit-Height Chart Container (height={235}) */}
          <div className="h-[235px] w-full shrink-0 my-0.5 relative">
            <ResponsiveContainer width="100%" height={235}>
              {chartType === 'bar' ? (
                <BarChart
                  data={chartData}
                  margin={{ top: 10, right: 10, left: -15, bottom: 20 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 9.5, fill: '#475569', fontWeight: 600 }}
                    interval={0}
                    angle={-18}
                    textAnchor="end"
                  />
                  <YAxis
                    tick={{ fontSize: 9.5, fill: '#64748b' }}
                    tickFormatter={(val) => `${currencySymbol}${val}`}
                  />
                  <Tooltip
                    formatter={(val) => [`${currencySymbol}${Number(val).toFixed(2)}`, 'Spend']}
                    contentStyle={{
                      backgroundColor: 'rgba(255, 255, 255, 0.95)',
                      borderRadius: '10px',
                      border: '1px solid #e2e8f0',
                      fontSize: '11px',
                      boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
                    }}
                  />
                  <Bar dataKey="amount" radius={[5, 5, 0, 0]}>
                    {chartData.map((entry, index) => (
                      <Cell key={`bar-cell-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              ) : (
                <PieChart>
                  <Tooltip
                    formatter={(val) => [`${currencySymbol}${Number(val).toFixed(2)}`, 'Spend']}
                    contentStyle={{
                      backgroundColor: 'rgba(255, 255, 255, 0.95)',
                      borderRadius: '10px',
                      border: '1px solid #e2e8f0',
                      fontSize: '11px',
                      boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
                    }}
                  />
                  <Pie
                    data={chartData.filter((d) => d.amount > 0)}
                    dataKey="amount"
                    nameKey="name"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={3}
                  >
                    {chartData.map((entry, index) => (
                      <Cell key={`pie-cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                </PieChart>
              )}
            </ResponsiveContainer>

            {/* Center label for donut */}
            {chartType === 'donut' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-[9px] uppercase font-bold text-slate-400">Total</span>
                <span className="text-xs font-black text-slate-800">
                  {currencySymbol}{Math.round(totalDisplayAmount)}
                </span>
              </div>
            )}
          </div>

          {/* Compact Non-Wrapping Filter Bar */}
          <div className="mt-auto shrink-0 pt-1.5 border-t border-slate-100">
            <div className="flex items-center justify-between mb-1 text-[10px] font-bold text-slate-500">
              <span className="flex items-center gap-1">
                <Filter className="w-2.5 h-2.5 text-indigo-600" />
                <span>Filter Log:</span>
              </span>
              {selectedCategory !== 'all' && (
                <button
                  onClick={() => handleCategoryFilter('all')}
                  className="text-[10px] font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-0.5"
                >
                  <X className="w-2.5 h-2.5" /> Clear
                </button>
              )}
            </div>

            <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-1.5 horizontal-pill-scrollbar">
              <button
                type="button"
                onClick={() => handleCategoryFilter('all')}
                className={`shrink-0 whitespace-nowrap px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all shadow-2xs ${
                  selectedCategory === 'all'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 border border-slate-200/80'
                }`}
              >
                All
              </button>

              {CATEGORY_CONFIG.map((cat) => {
                const isSelected = selectedCategory === cat.value;
                return (
                  <button
                    key={cat.value}
                    type="button"
                    onClick={() => handleCategoryFilter(cat.value)}
                    className={`shrink-0 whitespace-nowrap flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold transition-all shadow-2xs border ${
                      isSelected
                        ? 'ring-2 ring-indigo-500 scale-102 ' + cat.badge
                        : cat.badge + ' opacity-85 hover:opacity-100'
                    }`}
                  >
                    <span>{cat.emoji}</span>
                    <span>{cat.value}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* ============================================================ */}
        {/* MIDDLE COLUMN (lg:col-span-3 flex flex-col min-h-0 — Breakdown) */}
        {/* ============================================================ */}
        <div className="lg:col-span-3 flex flex-col min-h-0 bg-white/85 backdrop-blur-md border border-white/80 shadow-sm rounded-2xl p-3 flex flex-col justify-between overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-slate-100 shrink-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <div className="w-5 h-5 rounded-md bg-indigo-50 border border-indigo-200/60 flex items-center justify-center shrink-0">
                <TrendingUp className="w-3 h-3 text-indigo-600" />
              </div>
              <h2 className="font-extrabold text-xs text-slate-900 tracking-tight truncate">
                Category Breakdown
              </h2>
            </div>
            <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-1.5 py-0.2 rounded-md shrink-0">
              8 Groups
            </span>
          </div>

          {/* 8 Categories list */}
          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar space-y-1.5 pr-0.5">
            {CATEGORY_CONFIG.map((cat) => {
              const amount = categoryTotalsMap[cat.value] || 0;
              const pct =
                totalDisplayAmount > 0
                  ? Math.round((amount / totalDisplayAmount) * 100)
                  : 0;
              const isSelected = selectedCategory === cat.value;

              return (
                <div
                  key={cat.value}
                  onClick={() => handleCategoryFilter(cat.value)}
                  className={`p-1.5 rounded-xl border transition-all cursor-pointer shadow-2xs group ${
                    isSelected
                      ? 'bg-indigo-50/90 border-indigo-300 ring-2 ring-indigo-400'
                      : 'bg-white/90 hover:bg-white border-slate-200/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-xs">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-xs shrink-0">{cat.emoji}</span>
                      <span className="font-bold text-slate-800 truncate text-[11px] group-hover:text-indigo-600 transition-colors">
                        {cat.value}
                      </span>
                    </div>
                    <span className="font-black text-slate-900 text-xs shrink-0">
                      {currencySymbol}{amount.toFixed(2)}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 mt-1">
                    <div className="flex-1 bg-slate-100 rounded-full h-1.5 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.max(pct, amount > 0 ? 5 : 0)}%`,
                          backgroundColor: cat.color,
                        }}
                      />
                    </div>
                    <span className="text-[9.5px] font-bold text-slate-400 shrink-0 w-6 text-right">
                      {pct}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Footer Filter Status */}
          <div className="pt-1.5 mt-1 border-t border-slate-100 shrink-0 text-center">
            <span className="text-[10px] text-slate-400 font-semibold block truncate">
              {selectedCategory === 'all'
                ? '💡 Click any category to filter log'
                : `Filtered by ${selectedCategory} (click to clear)`}
            </span>
          </div>
        </div>

        {/* ============================================================ */}
        {/* RIGHT COLUMN (lg:col-span-4 flex flex-col min-h-0 — Log) */}
        {/* ============================================================ */}
        <div className="lg:col-span-4 flex flex-col min-h-0 bg-white/85 backdrop-blur-md border border-white/80 shadow-sm rounded-2xl p-3 flex flex-col gap-2 overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between shrink-0 pb-1.5 border-b border-slate-100">
            <div className="flex items-center gap-1.5">
              <Receipt className="w-3.5 h-3.5 text-violet-600" />
              <h2 className="font-extrabold text-xs text-slate-900 tracking-tight">
                Expense Log
              </h2>
              <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-violet-100 text-violet-800">
                {filteredExpenses.length}
              </span>
            </div>

            {selectedCategory !== 'all' && (
              <button
                onClick={() => handleCategoryFilter('all')}
                className="text-[10px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 rounded-md flex items-center gap-1 transition-colors hover:bg-indigo-100"
              >
                <span>{selectedCategory}</span>
                <X className="w-2.5 h-2.5" />
              </button>
            )}
          </div>

          {/* SMS Sync / Scanner Header & Action */}
          <div className="bg-gradient-to-r from-violet-50 to-indigo-50 border border-violet-200/70 rounded-xl p-2 shrink-0 space-y-1.5 shadow-2xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 min-w-0">
                <Smartphone className="w-3.5 h-3.5 text-violet-600 animate-pulse" />
                <span className="text-[11px] font-black text-slate-800 tracking-tight">
                  Auto SMS Sync
                </span>
                <span className="text-[8.5px] font-extrabold px-1.5 py-0.2 rounded bg-violet-100 text-violet-700">
                  Android
                </span>
              </div>
              <button
                onClick={() => setShowManualAdd(!showManualAdd)}
                className="text-[9.5px] font-bold text-violet-700 hover:text-violet-900 transition-colors"
              >
                {showManualAdd ? 'Hide Manual' : '+ Manual'}
              </button>
            </div>

            <button
              onClick={handleSyncSMS}
              disabled={isScanningSMS}
              className="w-full py-1.5 px-2.5 rounded-lg bg-violet-600 hover:bg-violet-700 active:scale-[0.99] text-white text-[11px] font-extrabold flex items-center justify-center gap-1.5 shadow-xs transition-all disabled:opacity-75"
            >
              <RefreshCw className={`w-3 h-3 ${isScanningSMS ? 'animate-spin' : ''}`} />
              <span>{isScanningSMS ? 'Reading SMS Inbox...' : '⚡ Sync SMS Debit Expenses'}</span>
            </button>

            {smsStatus && (
              <div className="text-[10px] font-bold text-center px-1.5 py-0.5 rounded bg-white text-violet-800 border border-violet-100">
                {smsStatus}
              </div>
            )}
          </div>

          {/* Optional Manual Add Expense Form */}
          {showManualAdd && (
            <form
              onSubmit={handleAddExpense}
              className="bg-slate-50/90 border border-slate-200/80 rounded-xl p-2 space-y-1.5 shadow-2xs shrink-0 animate-fade-in"
            >
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  required
                  placeholder="Title (e.g. Lunch, Uber)"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="flex-1 min-w-0 text-xs px-2 py-1 rounded-lg border border-slate-200 bg-white font-medium text-slate-900 focus:outline-none focus:ring-1 focus:ring-indigo-500 placeholder-slate-400"
                />
                <div className="relative w-20 shrink-0">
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
                    className="w-full text-xs pl-5 pr-1.5 py-1 rounded-lg border border-slate-200 bg-white font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-indigo-500 placeholder-slate-400"
                  />
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="flex-1 min-w-0 text-xs px-1.5 py-1 rounded-lg border border-slate-200 bg-white font-medium text-slate-900 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  {CATEGORY_CONFIG.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.emoji} {c.value}
                    </option>
                  ))}
                </select>

                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-24 shrink-0 text-xs px-1 py-1 rounded-lg border border-slate-200 bg-white font-medium text-slate-900 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />

                <button
                  type="submit"
                  disabled={submitting}
                  className="px-2.5 py-1 bg-violet-600 hover:bg-violet-700 active:scale-95 text-white font-bold text-xs rounded-lg flex items-center gap-1 transition-all shadow-2xs shrink-0"
                >
                  <Plus className="w-3 h-3" />
                  <span>{submitting ? '...' : 'Add'}</span>
                </button>
              </div>
            </form>
          )}

          {/* Internal Scrollable Area for Expenses List */}
          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-0.5 space-y-1.5">
            {filteredExpenses.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center py-8 text-center text-slate-400">
                <Receipt className="w-7 h-7 text-slate-300 mx-auto mb-1.5" />
                <p className="font-bold text-xs text-slate-700">
                  {selectedCategory === 'all'
                    ? 'No expenses logged yet'
                    : `No ${selectedCategory} expenses`}
                </p>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  {selectedCategory === 'all'
                    ? 'Use the form above to log your first expense.'
                    : 'Click another category or add an expense in this category.'}
                </p>
              </div>
            ) : (
              filteredExpenses.map((item) => {
                const isDeleting = deletingId === item.id;
                const catConf = getCategoryConfig(item.category);

                return (
                  <div
                    key={item.id}
                    className="bg-white/95 hover:bg-white border border-slate-200/80 rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-2 shadow-2xs transition-all duration-150 group"
                  >
                    {/* Left: Category Badge & Details */}
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`text-[9.5px] font-bold px-1.5 py-0.5 rounded-md border shrink-0 flex items-center gap-0.5 ${catConf.badge}`}
                      >
                        <span>{catConf.emoji}</span>
                        <span>{catConf.value}</span>
                      </span>

                      <div className="min-w-0">
                        <span className="font-bold text-xs text-slate-900 block truncate">
                          {item.title}
                        </span>
                        <span className="text-[10px] text-slate-400 block">
                          {formatDate(item.expense_date)}
                        </span>
                      </div>
                    </div>

                    {/* Right: Amount & Delete Button */}
                    <div className="flex items-center gap-1.5 shrink-0">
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
      </div>
    </div>
  );
}
