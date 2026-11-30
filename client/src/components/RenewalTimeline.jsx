import React, { useState } from 'react';
import {
  Calendar,
  AlertCircle,
  ExternalLink,
  CheckCircle2,
  TrendingUp,
  Clock,
  Sparkles,
  Zap,
  FileText,
} from 'lucide-react';
import { playPop, playAlert, playSuccess } from '../utils/soundEffects.js';

export default function RenewalTimeline({
  subscriptions = [],
  priceHikes = [],
  searchQuery = '',
  openDrawer,
  refresh,
  currencySymbol = '$',
}) {
  const [typeFilter, setTypeFilter] = useState('all'); // 'all' | 'subscription' | 'bill'

  // Helper to get days until next renewal
  const getDaysUntil = (sub) => {
    if (sub.nextCharge?.days_until !== undefined) {
      return sub.nextCharge.days_until;
    }
    if (sub.next_renewal_date) {
      const now = new Date();
      const ren = new Date(sub.next_renewal_date);
      const diffTime = ren - now;
      return Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
    }
    return 30; // fallback
  };

  // Filter by type and search query
  const filtered = subscriptions.filter((sub) => {
    // Type filter
    if (typeFilter === 'subscription' && sub.item_type === 'bill') return false;
    if (typeFilter === 'bill' && sub.item_type !== 'bill') return false;

    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      sub.name?.toLowerCase().includes(q) ||
      sub.category?.toLowerCase().includes(q) ||
      sub.billing_cycle?.toLowerCase().includes(q) ||
      sub.payment_method?.toLowerCase().includes(q) ||
      (sub.item_type && sub.item_type.toLowerCase().includes(q))
    );
  });

  // Group subscriptions
  const groups = {
    urgent: [], // 0-2 days
    upcoming: [], // 3-7 days
    later: [], // 8+ days
  };

  filtered.forEach((sub) => {
    const days = getDaysUntil(sub);
    const enriched = { ...sub, computedDays: days };
    if (days <= 2) groups.urgent.push(enriched);
    else if (days <= 7) groups.upcoming.push(enriched);
    else groups.later.push(enriched);
  });

  // Sort each group ascending by computedDays
  groups.urgent.sort((a, b) => a.computedDays - b.computedDays);
  groups.upcoming.sort((a, b) => a.computedDays - b.computedDays);
  groups.later.sort((a, b) => a.computedDays - b.computedDays);

  const handleCardClick = (sub) => {
    playPop();
    openDrawer(sub);
  };

  // Fixed Keep Button: passes { reviewed_cycle: 1 } and refreshes immediately
  const handleKeep = async (e, id) => {
    e.stopPropagation();
    playPop();
    try {
      const res = await fetch(`/api/subscriptions/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reviewed_cycle: 1 }),
      });
      if (res.ok) {
        playSuccess();
        if (refresh) refresh();
      }
    } catch (err) {
      console.error('Failed to keep cycle', err);
    }
  };

  // Mark Paid for Bills (advances cycle and resets reviewed_cycle)
  const handleMarkPaid = async (e, id) => {
    e.stopPropagation();
    playPop();
    try {
      const res = await fetch(`/api/subscriptions/${id}/mark-paid`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      if (res.ok) {
        playSuccess();
        if (refresh) refresh();
      }
    } catch (err) {
      console.error('Failed to mark paid', err);
    }
  };

  const handleCancel = (e, url) => {
    e.stopPropagation();
    playAlert();
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  // Service brand color helper for avatar
  const getBadgeColor = (name = '', category = '') => {
    const lower = name.toLowerCase();
    if (lower.includes('netflix')) return 'bg-red-600 text-white';
    if (lower.includes('spotify')) return 'bg-emerald-600 text-white';
    if (lower.includes('prime') || lower.includes('amazon')) return 'bg-sky-600 text-white';
    if (lower.includes('hotstar')) return 'bg-blue-700 text-white';
    if (lower.includes('youtube')) return 'bg-rose-600 text-white';
    if (lower.includes('google')) return 'bg-amber-600 text-white';
    if (lower.includes('apple') || lower.includes('icloud')) return 'bg-slate-800 text-white';
    if (lower.includes('chatgpt') || lower.includes('openai')) return 'bg-teal-600 text-white';
    if (category.toLowerCase().includes('entertainment')) return 'bg-purple-600 text-white';
    return 'bg-indigo-600 text-white';
  };

  const isHike = (id) => priceHikes.some((h) => h.id === id);

  const renderGroup = (title, items, badgeColor, headerClass) => {
    if (items.length === 0) return null;

    return (
      <div className="space-y-1.5">
        <div className={`px-2 py-1 rounded-lg text-xs font-bold flex items-center justify-between ${headerClass}`}>
          <span>{title}</span>
          <span className="text-[11px] opacity-80 font-medium">
            {items.length} {items.length === 1 ? 'service' : 'services'}
          </span>
        </div>

        <div className="space-y-2">
          {items.map((sub) => {
            const hasHike = isHike(sub.id);
            const usage = sub.usage_level || 'Medium';
            const isKept = Boolean(sub.reviewed_cycle);

            return (
              <div
                key={sub.id}
                onClick={() => handleCardClick(sub)}
                className={`group relative bg-white/95 hover:bg-white border rounded-xl p-2.5 transition-all duration-150 shadow-xs hover:shadow-md cursor-pointer flex items-center justify-between gap-3 ${
                  hasHike
                    ? 'border-red-400 bg-red-50/20'
                    : sub.computedDays <= 2
                    ? 'border-red-200'
                    : sub.computedDays <= 7
                    ? 'border-amber-200'
                    : 'border-slate-200/90'
                }`}
              >
                {/* Left section: Avatar & Details */}
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 shadow-xs ${getBadgeColor(
                      sub.name,
                      sub.category
                    )}`}
                  >
                    {sub.name ? sub.name.substring(0, 2).toUpperCase() : 'SUB'}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-bold text-sm text-slate-900 group-hover:text-indigo-600 transition-colors truncate">
                        {sub.name}
                      </span>

                      {/* Clean Green Kept Pill */}
                      {isKept && (
                        <span className="bg-emerald-100 text-emerald-800 font-extrabold px-1.5 py-0.2 rounded text-[10px] flex items-center gap-0.5 border border-emerald-200">
                          <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600" />
                          Kept
                        </span>
                      )}

                      {/* Subtle Bill tag */}
                      {sub.item_type === 'bill' && (
                        <span className="bg-amber-100 text-amber-800 font-extrabold px-1.5 py-0.2 rounded text-[10px] border border-amber-200">
                          Bill
                        </span>
                      )}

                      {/* Free trial tag */}
                      {Boolean(sub.is_trial) && (
                        <span className="bg-indigo-100 text-indigo-700 font-bold px-1.5 py-0.2 rounded text-[10px]">
                          Trial
                        </span>
                      )}

                      {/* Price hike tag */}
                      {hasHike && (
                        <span className="bg-red-600 text-white font-bold px-1.5 py-0.2 rounded text-[10px] flex items-center gap-0.5 animate-pulse">
                          <TrendingUp className="w-2.5 h-2.5" />
                          Hike
                        </span>
                      )}

                      {/* Usage Badge */}
                      <span
                        className={`text-[10px] font-semibold px-1.5 py-0.2 rounded ${
                          usage === 'High'
                            ? 'bg-emerald-100 text-emerald-800'
                            : usage === 'Low'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {usage}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                      <span className="truncate max-w-[110px]">{sub.category || 'General'}</span>
                      <span>•</span>
                      <span className="capitalize">{sub.billing_cycle || 'monthly'}</span>
                      {sub.payment_method && (
                        <>
                          <span>•</span>
                          <span className="truncate max-w-[90px]">{sub.payment_method}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right section: Price, Due Days & Quick Actions */}
                <div className="flex items-center gap-2.5 shrink-0">
                  <div className="text-right">
                    <div className="font-extrabold text-sm text-slate-900">
                      {currencySymbol}{Number(sub.cost ?? sub.amount ?? 0).toFixed(2)}
                    </div>
                    <div
                      className={`text-[11px] font-medium ${
                        sub.computedDays <= 2
                          ? 'text-red-600 font-bold'
                          : sub.computedDays <= 7
                          ? 'text-amber-600 font-bold'
                          : 'text-slate-500'
                      }`}
                    >
                      {sub.computedDays === 0
                        ? 'Due Today'
                        : sub.computedDays === 1
                        ? 'Due Tomorrow'
                        : `in ${sub.computedDays} days`}
                    </div>
                  </div>

                  {/* Quick Action buttons */}
                  <div className="flex items-center gap-1">
                    {sub.item_type === 'bill' ? (
                      <button
                        title="Mark Bill as Paid (advances next due date)"
                        onClick={(e) => handleMarkPaid(e, sub.id)}
                        className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold rounded-lg text-[10px] flex items-center gap-1 transition-all shadow-2xs"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Mark Paid</span>
                      </button>
                    ) : (
                      <>
                        <button
                          title={isKept ? 'Already kept for this cycle' : 'Keep & mark cycle reviewed'}
                          onClick={(e) => handleKeep(e, sub.id)}
                          className={`p-1.5 rounded-lg transition-colors ${
                            isKept
                              ? 'text-emerald-600 bg-emerald-50'
                              : 'text-slate-400 hover:text-emerald-600 hover:bg-emerald-50'
                          }`}
                        >
                          <CheckCircle2 className="w-4 h-4" />
                        </button>
                        {sub.cancel_url && (
                          <button
                            title="Open Official Cancel Page"
                            onClick={(e) => handleCancel(e, sub.cancel_url)}
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="bg-white/80 backdrop-blur-md border border-white/70 shadow-sm rounded-2xl flex flex-col min-h-0 h-full p-3.5">
      {/* Card Header with Compact Filter Bar */}
      <div className="flex items-center justify-between pb-2.5 mb-2 border-b border-slate-100 shrink-0 gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-indigo-600" />
          <h2 className="font-bold text-sm text-slate-900 tracking-tight">
            Schedule & Renewals
          </h2>
          <span className="text-[11px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full">
            {filtered.length}
          </span>
        </div>

        {/* Filter Bar: All | Subscriptions | Bills */}
        <div className="flex items-center bg-slate-100/90 p-0.5 rounded-lg border border-slate-200/60 text-[11px] font-semibold">
          <button
            type="button"
            onClick={() => {
              playPop();
              setTypeFilter('all');
            }}
            className={`px-2 py-0.5 rounded-md transition-all ${
              typeFilter === 'all'
                ? 'bg-white text-indigo-700 shadow-2xs font-bold'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            All
          </button>
          <button
            type="button"
            onClick={() => {
              playPop();
              setTypeFilter('subscription');
            }}
            className={`px-2 py-0.5 rounded-md transition-all ${
              typeFilter === 'subscription'
                ? 'bg-white text-indigo-700 shadow-2xs font-bold'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            Subscriptions
          </button>
          <button
            type="button"
            onClick={() => {
              playPop();
              setTypeFilter('bill');
            }}
            className={`px-2 py-0.5 rounded-md transition-all ${
              typeFilter === 'bill'
                ? 'bg-white text-amber-800 shadow-2xs font-bold'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            Bills
          </button>
        </div>
      </div>

      {/* Internal Scroll Area strictly inside card */}
      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1 space-y-3">
        {subscriptions.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center py-16 text-center text-slate-500">
            <Clock className="w-10 h-10 text-slate-300 mx-auto mb-2.5" />
            <p className="font-bold text-sm text-slate-800">No subscriptions yet</p>
            <p className="text-xs text-slate-500 mt-1 max-w-xs">
              Click <span className="font-semibold text-indigo-600">+ Add Subscription</span> or use <span className="font-semibold text-indigo-600">Quick-Add</span> on the right.
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center text-slate-500">
            <Clock className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="font-medium text-sm text-slate-700">No matching subscriptions</p>
            <p className="text-xs text-slate-500 mt-0.5">
              Try searching with a different keyword
            </p>
          </div>
        ) : (
          <>
            {renderGroup(
              '🔴 Due Tomorrow / Urgent (0-2 Days)',
              groups.urgent,
              'bg-red-600',
              'text-red-800 bg-red-100/70 border border-red-200'
            )}
            {renderGroup(
              '🟠 Next 7 Days',
              groups.upcoming,
              'bg-amber-500',
              'text-amber-900 bg-amber-100/70 border border-amber-200'
            )}
            {renderGroup(
              '🟢 Later This Month & Beyond',
              groups.later,
              'bg-emerald-600',
              'text-slate-800 bg-slate-100/90 border border-slate-200'
            )}
          </>
        )}
      </div>
    </div>
  );
}
