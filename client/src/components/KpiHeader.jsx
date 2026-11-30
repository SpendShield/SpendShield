import React from 'react';
import { CreditCard, Activity, CalendarClock, Clock, Receipt } from 'lucide-react';

export default function KpiHeader({ dashboard, expensesSummary, currencySymbol = '$' }) {
  const totalMonthly = Number(dashboard?.totalMonthly ?? 0);
  const totalAnnual = Number(dashboard?.totalAnnual ?? 0);
  const activeCount = Number(dashboard?.activeCount ?? 0);
  const sevenDayOutflow = Number(dashboard?.sevenDayOutflow ?? 0);
  const nextCharge = dashboard?.nextCharge || null;
  const nextChargeCost = Number(nextCharge?.cost ?? nextCharge?.amount ?? 0);

  const monthlyExpenseTotal = Number(
    expensesSummary?.monthlyExpenseTotal ??
      expensesSummary?.summary?.monthlyExpenseTotal ??
      0
  );

  const combinedMonthly = totalMonthly + monthlyExpenseTotal;

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
      {/* 1. Monthly Recurring (Bold Gradient Hero Card) */}
      <div className="bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-600 text-white rounded-xl py-2 px-3 flex items-center justify-between shadow-sm relative overflow-hidden">
        <div className="min-w-0 z-10">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-100 block truncate">
              Recurring Spend
            </span>
            <span className="bg-white/20 text-white text-[10px] font-bold px-1.5 py-0.2 rounded-full">
              Hero
            </span>
          </div>
          <div className="flex items-baseline gap-1.5 mt-0.5">
            <span className="text-xl font-black text-white tracking-tight">
              {currencySymbol}{totalMonthly.toFixed(2)}
            </span>
            <span className="text-xs text-indigo-100 font-semibold">/mo</span>
          </div>
          <span className="text-[10px] text-indigo-100/90 truncate block font-medium">
            Combined: {currencySymbol}{combinedMonthly.toFixed(2)}/mo
          </span>
        </div>
        <div className="w-8 h-8 rounded-lg bg-white/20 backdrop-blur-xs flex items-center justify-center shrink-0 z-10">
          <CreditCard className="w-4 h-4 text-white" />
        </div>
        <div className="absolute -right-6 -bottom-6 w-20 h-20 rounded-full bg-white/10 blur-xl pointer-events-none" />
      </div>

      {/* 2. This Month's Daily Expenses (Alongside Recurring Spend) */}
      <div className="bg-white/85 backdrop-blur-md border border-white/70 shadow-sm rounded-xl py-2 px-3 flex items-center justify-between">
        <div className="min-w-0">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-violet-600 block truncate">
            Month's Expenses
          </span>
          <div className="flex items-baseline gap-1.5 mt-0.5">
            <span className="text-xl font-extrabold text-slate-900 tracking-tight">
              {currencySymbol}{monthlyExpenseTotal.toFixed(2)}
            </span>
            <span className="text-[10px] font-bold text-violet-700 bg-violet-100/80 px-1.5 py-0.2 rounded-full">
              Tracker
            </span>
          </div>
          <span className="text-[11px] text-slate-500 truncate block">
            Daily personal spend
          </span>
        </div>
        <div className="w-8 h-8 rounded-lg bg-violet-50 border border-violet-100 flex items-center justify-center shrink-0">
          <Receipt className="w-4 h-4 text-violet-600" />
        </div>
      </div>

      {/* 3. Active Services */}
      <div className="bg-white/85 backdrop-blur-md border border-white/70 shadow-sm rounded-xl py-2 px-3 flex items-center justify-between">
        <div className="min-w-0">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-600 block truncate">
            Active Services
          </span>
          <div className="flex items-baseline gap-1.5 mt-0.5">
            <span className="text-xl font-extrabold text-slate-900 tracking-tight">
              {activeCount}
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-100/80 px-1.5 py-0.2 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              Live
            </span>
          </div>
          <span className="text-[11px] text-slate-500 truncate block">
            Monitored 24/7
          </span>
        </div>
        <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-100 flex items-center justify-center shrink-0">
          <Activity className="w-4 h-4 text-emerald-600" />
        </div>
      </div>

      {/* 4. Upcoming 7-Day Outflow */}
      <div className="bg-white/85 backdrop-blur-md border border-white/70 shadow-sm rounded-xl py-2 px-3 flex items-center justify-between">
        <div className="min-w-0">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-600 block truncate">
            7-Day Outflow
          </span>
          <div className="flex items-baseline gap-1.5 mt-0.5">
            <span className="text-xl font-extrabold text-slate-900 tracking-tight">
              {currencySymbol}{sevenDayOutflow.toFixed(2)}
            </span>
          </div>
          <span className="text-[11px] text-slate-500 truncate block">
            Next 7 calendar days
          </span>
        </div>
        <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-100 flex items-center justify-center shrink-0">
          <CalendarClock className="w-4 h-4 text-amber-600" />
        </div>
      </div>

      {/* 5. Next Upcoming Charge */}
      <div className="bg-white/85 backdrop-blur-md border border-white/70 shadow-sm rounded-xl py-2 px-3 flex items-center justify-between col-span-2 sm:col-span-1">
        <div className="min-w-0">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-sky-600 block truncate">
            Next Charge
          </span>
          <div className="flex items-baseline gap-1.5 mt-0.5">
            <span className="text-xl font-extrabold text-slate-900 tracking-tight">
              {nextCharge ? `${currencySymbol}${nextChargeCost.toFixed(2)}` : 'No charges'}
            </span>
            <span className="text-[11px] font-semibold text-sky-700 bg-sky-100/80 px-1.5 py-0.2 rounded-full truncate">
              {nextCharge?.days_until !== undefined
                ? nextCharge.days_until === 0
                  ? 'Today'
                  : `in ${nextCharge.days_until}d`
                : 'None'}
            </span>
          </div>
          <span className="text-[11px] text-slate-500 truncate block">
            {nextCharge?.service_name || nextCharge?.name || 'No upcoming charges'}
          </span>
        </div>
        <div className="w-8 h-8 rounded-lg bg-sky-50 border border-sky-100 flex items-center justify-center shrink-0">
          <Clock className="w-4 h-4 text-sky-600" />
        </div>
      </div>
    </div>
  );
}