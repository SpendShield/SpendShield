import React, { useState } from 'react';
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { AlertCircle, TrendingDown, Layers, ExternalLink, PieChart as PieIcon, Wallet } from 'lucide-react';
import { playAlert, playPop } from '../utils/soundEffects.js';

const PALETTE = [
  '#6366f1', // Indigo
  '#06b6d4', // Cyan
  '#10b981', // Emerald
  '#f59e0b', // Amber
  '#ec4899', // Pink
  '#8b5cf6', // Purple
  '#3b82f6', // Blue
  '#14b8a6', // Teal
];

export default function SpendInsights({
  dashboard,
  subscriptions = [],
  expensesSummary,
  currencySymbol = '$',
}) {
  const [financeMode, setFinanceMode] = useState('recurring'); // 'recurring' | 'all'

  const hasExpenses = Boolean(
    expensesSummary &&
    ((expensesSummary.categoryTotals && expensesSummary.categoryTotals.length > 0) ||
      Number(expensesSummary.monthlyExpenseTotal) > 0)
  );

  if (subscriptions.length === 0 && !hasExpenses) {
    return (
      <div className="h-64 flex flex-col items-center justify-center p-6 text-center bg-slate-50/70 border border-slate-200/70 rounded-xl">
        <PieIcon className="w-10 h-10 text-slate-300 mx-auto mb-2.5" />
        <p className="font-bold text-sm text-slate-800">No finance data yet</p>
        <p className="text-xs text-slate-500 mt-1 max-w-xs">
          Add subscriptions, bills, or daily expenses to visualize your spending breakdown.
        </p>
      </div>
    );
  }

  // Recurring categories
  const recurringSpend = dashboard?.categorySpend || [];

  // Combined categories calculation
  const combinedCatMap = {};
  recurringSpend.forEach((c) => {
    const catName = c.category || c.name || 'General';
    const amount = Number(c.total || c.totalMonthly || c.amount || 0);
    combinedCatMap[catName] = (combinedCatMap[catName] || 0) + amount;
  });

  const expCatTotals = expensesSummary?.categoryTotals || [];
  expCatTotals.forEach((e) => {
    const catName = e.category || e.name || 'Other';
    const amount = Number(e.total || e.amount || 0);
    combinedCatMap[catName] = (combinedCatMap[catName] || 0) + amount;
  });

  const combinedCategories = Object.entries(combinedCatMap)
    .map(([name, amount]) => ({
      name,
      amount: Number(amount.toFixed(2)),
    }))
    .sort((a, b) => b.amount - a.amount);

  const activeCategories =
    financeMode === 'all'
      ? combinedCategories
      : recurringSpend.map((c) => ({
          name: c.category || c.name || 'General',
          amount: Number(Number(c.total || c.totalMonthly || c.amount || 0).toFixed(2)),
        }));

  // Format data for Recharts Donut Chart
  const chartData = activeCategories.map((c, i) => ({
    name: c.name,
    amount: c.amount,
    color: PALETTE[i % PALETTE.length],
  }));

  const totalMonthlySpend = chartData.reduce((acc, c) => acc + c.amount, 0);

  // Find duplicate categories (>1 subscription in the same category)
  const categoryMap = {};
  subscriptions.forEach((s) => {
    const cat = s.category || 'Uncategorized';
    if (!categoryMap[cat]) categoryMap[cat] = [];
    categoryMap[cat].push(s);
  });

  const duplicateCategories = Object.entries(categoryMap).filter(
    ([_, list]) => list.length > 1
  );

  // Find low-usage subscriptions
  const lowUsageSubs = subscriptions.filter(
    (s) => (s.usage_level || '').toLowerCase() === 'low'
  );

  const totalLowUsageAnnualSavings = lowUsageSubs.reduce((acc, s) => {
    const mult = s.billing_cycle === 'yearly' || s.billing_cycle === 'annual' ? 1 : 12;
    return acc + (Number(s.cost) || 0) * mult;
  }, 0);

  const handleCancelClick = (url) => {
    playAlert();
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div className="space-y-3">
      {/* 1. Category Spend Donut Chart Side-by-Side with Legend (Fixed height 170px) */}
      <div className="bg-slate-50/80 border border-slate-200/80 rounded-xl p-2.5">
        <div className="flex items-center justify-between mb-1.5 text-xs flex-wrap gap-1">
          <div className="flex items-center gap-1.5 font-bold text-slate-800">
            <PieIcon className="w-3.5 h-3.5 text-indigo-600" />
            <span>{financeMode === 'all' ? 'All Finances Breakdown' : 'Recurring Category Spend'}</span>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Toggle: Recurring vs All Finances */}
            <div className="flex items-center bg-slate-200/70 p-0.5 rounded-lg text-[10px] font-semibold">
              <button
                type="button"
                onClick={() => {
                  playPop();
                  setFinanceMode('recurring');
                }}
                className={`px-2 py-0.5 rounded-md transition-all ${
                  financeMode === 'recurring'
                    ? 'bg-white text-indigo-700 shadow-2xs font-bold'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Recurring
              </button>
              <button
                type="button"
                onClick={() => {
                  playPop();
                  setFinanceMode('all');
                }}
                className={`px-2 py-0.5 rounded-md transition-all ${
                  financeMode === 'all'
                    ? 'bg-white text-indigo-700 shadow-2xs font-bold'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                All Finances
              </button>
            </div>

            <span className="text-[11px] font-bold text-slate-700">
              {currencySymbol}{totalMonthlySpend.toFixed(2)}
            </span>
          </div>
        </div>

        {chartData.length > 0 ? (
          <div className="flex items-center justify-between gap-3 h-[170px]">
            {/* Donut Chart (Left Half) */}
            <div className="w-[160px] h-[160px] shrink-0 relative">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Tooltip
                    formatter={(value) => [`${currencySymbol}${value}`, 'Monthly Spend']}
                    contentStyle={{
                      backgroundColor: 'rgba(255, 255, 255, 0.95)',
                      borderRadius: '8px',
                      borderColor: '#e2e8f0',
                      fontSize: '11px',
                      boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
                    }}
                  />
                  <Pie
                    data={chartData}
                    dataKey="amount"
                    nameKey="name"
                    innerRadius={38}
                    outerRadius={65}
                    paddingAngle={3}
                  >
                    {chartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>

              {/* Inner Donut Center Text */}
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-[10px] uppercase font-bold text-slate-400">
                  Spend
                </span>
                <span className="text-xs font-black text-slate-800">
                  {currencySymbol}{Math.round(totalMonthlySpend)}
                </span>
              </div>
            </div>

            {/* Interactive Side Legend (Right Half) */}
            <div className="flex-1 min-w-0 max-h-[160px] overflow-y-auto custom-scrollbar pr-1 space-y-1.5">
              {chartData.map((item) => {
                const pct =
                  totalMonthlySpend > 0
                    ? Math.round((item.amount / totalMonthlySpend) * 100)
                    : 0;

                return (
                  <div
                    key={item.name}
                    className="bg-white/80 border border-slate-200/60 rounded-lg p-1.5 flex items-center justify-between text-xs gap-1.5 shadow-2xs"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="font-semibold text-slate-800 truncate text-[11px]">
                        {item.name}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 text-right">
                      <span className="text-[10px] text-slate-400 font-medium">
                        {pct}%
                      </span>
                      <span className="font-bold text-slate-900 text-[11px]">
                        {currencySymbol}{item.amount.toFixed(2)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="h-[170px] flex items-center justify-center text-xs text-slate-400">
            No category spend recorded yet.
          </div>
        )}
      </div>

      {/* 2. Duplicate Overlap Alerts */}
      {duplicateCategories.length > 0 && (
        <div className="bg-amber-50/90 border border-amber-200/90 rounded-xl p-2.5 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
            <Layers className="w-3.5 h-3.5 text-amber-700 shrink-0" />
            <span>Duplicate Category Overlap</span>
          </div>

          <div className="space-y-1">
            {duplicateCategories.map(([cat, list]) => (
              <div
                key={cat}
                className="bg-white/80 rounded-lg px-2 py-1 text-[11px] text-slate-700 flex items-center justify-between border border-amber-100"
              >
                <div>
                  <strong className="text-amber-950">{cat}:</strong>{' '}
                  <span className="text-slate-600">
                    {list.map((s) => s.name).join(', ')}
                  </span>
                </div>
                <span className="text-[10px] font-semibold text-amber-800 bg-amber-100 px-1.5 py-0.2 rounded shrink-0">
                  {list.length} services
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. Low-Usage Cut Candidates */}
      {lowUsageSubs.length > 0 && (
        <div className="bg-rose-50/90 border border-rose-200/90 rounded-xl p-2.5 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold text-rose-900">
            <div className="flex items-center gap-1.5">
              <TrendingDown className="w-3.5 h-3.5 text-rose-600 shrink-0" />
              <span>Low-Usage Cut Candidates</span>
            </div>
            <span className="text-[10px] bg-rose-200/80 text-rose-900 px-2 py-0.5 rounded-full font-bold select-none">
              Est. Savings: {currencySymbol}{totalLowUsageAnnualSavings.toFixed(0)}/yr
            </span>
          </div>

          <div className="space-y-1">
            {lowUsageSubs.map((sub) => (
              <div
                key={sub.id}
                className="bg-white/80 rounded-lg px-2 py-1 text-[11px] text-slate-700 flex items-center justify-between border border-rose-100"
              >
                <div className="truncate min-w-0 pr-1">
                  <span className="font-bold text-slate-900">{sub.name}</span>
                  <span className="text-slate-500 ml-1">
                    ({currencySymbol}{Number(sub.cost).toFixed(2)} / {sub.billing_cycle})
                  </span>
                </div>
                {sub.cancel_url && (
                  <button
                    onClick={() => handleCancelClick(sub.cancel_url)}
                    className="text-[10px] font-semibold text-rose-700 hover:text-rose-900 bg-rose-100 hover:bg-rose-200 px-1.5 py-0.5 rounded flex items-center gap-0.5 shrink-0 transition-colors"
                  >
                    <ExternalLink className="w-2.5 h-2.5" />
                    Cancel
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
