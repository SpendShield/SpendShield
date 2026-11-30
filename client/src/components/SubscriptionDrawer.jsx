import React, { useState, useEffect } from 'react';
import {
  X,
  CreditCard,
  Calendar,
  ExternalLink,
  Trash2,
  TrendingUp,
  ShieldAlert,
  Save,
  CheckCircle2,
  Clock,
  Sparkles,
  Info,
} from 'lucide-react';
import { playPop, playSuccess, playAlert } from '../utils/soundEffects.js';

export default function SubscriptionDrawer({ sub, onClose, refresh, currencySymbol = '$' }) {
  if (!sub) return null;

  const [usage, setUsage] = useState(sub.usage_level || 'Medium');
  const [costInput, setCostInput] = useState(
    sub.cost != null ? String(sub.cost) : ''
  );
  const [updatingPrice, setUpdatingPrice] = useState(false);
  const [updatingUsage, setUpdatingUsage] = useState(false);
  const [keeping, setKeeping] = useState(false);
  const [markingPaid, setMarkingPaid] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    setUsage(sub.usage_level || 'Medium');
    setCostInput(sub.cost != null ? String(sub.cost) : '');
    setMessage(null);
  }, [sub]);

  // Parse price_history safely
  let historyList = [];
  try {
    if (Array.isArray(sub.price_history)) {
      historyList = sub.price_history;
    } else if (typeof sub.price_history === 'string' && sub.price_history.trim()) {
      historyList = JSON.parse(sub.price_history);
    }
  } catch (e) {
    historyList = [];
  }

  const handleClose = () => {
    playPop();
    onClose();
  };

  const handleUpdatePrice = async (e) => {
    e.preventDefault();
    const newCost = parseFloat(costInput);
    if (isNaN(newCost) || newCost < 0) return;

    playPop();
    setUpdatingPrice(true);
    setMessage(null);

    try {
      const res = await fetch(`/api/subscriptions/${sub.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cost: newCost }),
      });

      if (res.ok) {
        if (newCost > (sub.cost || 0)) {
          playAlert(); // Price hike triggered!
          setMessage('Price updated! Instant red price-hike alert triggered.');
        } else {
          playSuccess();
          setMessage('Price updated successfully.');
        }
        if (refresh) refresh();
        setTimeout(() => setMessage(null), 3500);
      } else {
        setMessage('Failed to update price.');
      }
    } catch (err) {
      console.error('Failed to update price:', err);
      setMessage('Error updating price.');
    } finally {
      setUpdatingPrice(false);
    }
  };

  const handleUsageChange = async (newUsage) => {
    playPop();
    setUsage(newUsage);
    setUpdatingUsage(true);

    try {
      const res = await fetch(`/api/subscriptions/${sub.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usage_level: newUsage }),
      });
      if (res.ok) {
        playSuccess();
        if (refresh) refresh();
      }
    } catch (e) {
      console.error('Failed to update usage', e);
    } finally {
      setUpdatingUsage(false);
    }
  };

  const handleKeepCycle = async () => {
    playPop();
    setKeeping(true);
    try {
      const res = await fetch(`/api/subscriptions/${sub.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reviewed_cycle: 1 }),
      });
      if (res.ok) {
        playSuccess();
        setMessage('Subscription kept! Renewal cycle marked as reviewed.');
        if (refresh) refresh();
        setTimeout(() => setMessage(null), 3500);
      }
    } catch (err) {
      console.error('Keep cycle error:', err);
    } finally {
      setKeeping(false);
    }
  };

  const handleMarkPaid = async () => {
    playPop();
    setMarkingPaid(true);
    try {
      const res = await fetch(`/api/subscriptions/${sub.id}/mark-paid`, {
        method: 'POST',
      });
      if (res.ok) {
        playSuccess();
        setMessage('Bill marked as paid! Next due date advanced.');
        if (refresh) refresh();
        setTimeout(() => setMessage(null), 3500);
      }
    } catch (e) {
      console.error('Mark paid error', e);
    } finally {
      setMarkingPaid(false);
    }
  };

  const handleOneTapCancel = () => {
    playAlert();
    if (sub.cancel_url) {
      window.open(sub.cancel_url, '_blank', 'noopener,noreferrer');
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`Delete "${sub.name}" from SubGuard?`)) return;
    playAlert();
    setDeleting(true);

    try {
      const res = await fetch(`/api/subscriptions/${sub.id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        if (refresh) refresh();
        onClose();
      }
    } catch (e) {
      console.error('Delete failed:', e);
    } finally {
      setDeleting(false);
    }
  };

  const isKept = Boolean(sub.reviewed_cycle);
  const costNumber = Number(sub.cost ?? sub.amount ?? 0);

  return (
    <div className="fixed inset-0 z-50 overflow-hidden" role="dialog" aria-modal="true">
      {/* Backdrop overlay */}
      <div
        onClick={handleClose}
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity duration-200"
      />

      {/* Drawer Container */}
      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-white/95 backdrop-blur-md border-l border-slate-200/90 shadow-2xl flex flex-col justify-between overflow-hidden">
          {/* Top Header */}
          <div className="p-4 border-b border-slate-100 flex items-center justify-between shrink-0 bg-slate-50/70">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white font-bold text-sm flex items-center justify-center shrink-0">
                {sub.name ? sub.name.substring(0, 2).toUpperCase() : 'SG'}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h3 className="font-extrabold text-base text-slate-900 truncate">
                    {sub.name}
                  </h3>
                  {sub.item_type === 'bill' && (
                    <span className="bg-amber-100 text-amber-800 font-extrabold px-1.5 py-0.2 rounded text-[10px] border border-amber-200">
                      Bill
                    </span>
                  )}
                  {isKept && (
                    <span className="bg-emerald-100 text-emerald-800 font-extrabold px-1.5 py-0.2 rounded text-[10px] flex items-center gap-0.5 border border-emerald-200">
                      <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600" />
                      Kept
                    </span>
                  )}
                </div>
                <span className="text-xs text-slate-500 font-medium truncate block">
                  {sub.category || 'General'} • {sub.billing_cycle || 'monthly'}
                </span>
              </div>
            </div>

            <button
              onClick={handleClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-xl transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body Content - Scrollable */}
          <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-4">
            {message && (
              <div className="bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs font-semibold px-3 py-2 rounded-xl flex items-center gap-2">
                <Info className="w-4 h-4 text-indigo-600 shrink-0" />
                <span>{message}</span>
              </div>
            )}

            {/* Quick Metrics Grid */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-2.5">
                <span className="text-slate-500 text-[11px] block">Current Cost</span>
                <span className="text-lg font-extrabold text-slate-900">
                  {currencySymbol}{costNumber.toFixed(2)}
                </span>
                <span className="text-[11px] text-slate-400 block capitalize">
                  billed {sub.billing_cycle || 'monthly'}
                </span>
              </div>

              <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-2.5">
                <span className="text-slate-500 text-[11px] block">Payment Method</span>
                <span className="text-sm font-bold text-slate-800 block truncate mt-1">
                  {sub.payment_method || 'Direct Auto-Pay'}
                </span>
                <span className="text-[11px] text-slate-400 block truncate">
                  {sub.is_trial ? 'Free Trial Cycle' : 'Standard Plan'}
                </span>
              </div>
            </div>

            {/* Keep Cycle Review Action or Mark Bill as Paid */}
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 flex items-center justify-between gap-2">
              <div>
                <span className="text-xs font-bold text-slate-800 block">
                  {sub.item_type === 'bill' ? 'Bill Payment Status' : 'Cycle Review Status'}
                </span>
                <span className="text-[11px] text-slate-500 block">
                  {sub.item_type === 'bill'
                    ? `Due: ${sub.next_renewal_date || 'Upcoming'}`
                    : isKept
                    ? 'Marked as reviewed for this billing cycle.'
                    : 'Pending review before next charge.'}
                </span>
              </div>
              {sub.item_type === 'bill' ? (
                <button
                  type="button"
                  onClick={handleMarkPaid}
                  disabled={markingPaid}
                  className="text-xs font-bold px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all shadow-2xs bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {markingPaid ? 'Advancing...' : 'Mark Paid'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleKeepCycle}
                  disabled={keeping}
                  className={`text-xs font-bold px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all shadow-2xs ${
                    isKept
                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {isKept ? 'Re-confirm Kept' : 'Keep for Cycle'}
                </button>
              )}
            </div>

            {/* Usage Selector (Only for subscriptions) */}
            {sub.item_type !== 'bill' && (
              <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-800">Usage Level</span>
                  <span className="text-[11px] text-slate-500">
                    Flags cut candidates in Insights
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {['High', 'Medium', 'Low'].map((level) => {
                    const isSelected = usage === level;
                    return (
                      <button
                        key={level}
                        type="button"
                        onClick={() => handleUsageChange(level)}
                        className={`py-1.5 px-2 rounded-lg text-xs font-bold transition-all text-center ${
                          isSelected
                            ? level === 'High'
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : level === 'Low'
                              ? 'bg-rose-600 text-white shadow-xs'
                              : 'bg-indigo-600 text-white shadow-xs'
                            : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200/80'
                        }`}
                      >
                        {level}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Inline Update Price Form (Triggers Live Price-Hike Detection) */}
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-800">
                  Update Price (Test Price-Hike Alert)
                </span>
                <span className="text-[10px] text-slate-500">
                  Triggers alert if cost &gt; old
                </span>
              </div>

              <form onSubmit={handleUpdatePrice} className="flex gap-2">
                <div className="relative flex-1">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                    {currencySymbol}
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={costInput}
                    onChange={(e) => setCostInput(e.target.value)}
                    className="w-full text-xs pl-6 pr-2 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold text-slate-900 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    placeholder="0.00"
                  />
                </div>
                <button
                  type="submit"
                  disabled={updatingPrice}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs px-3 py-1.5 rounded-lg flex items-center gap-1 shadow-2xs transition-colors shrink-0"
                >
                  <Save className="w-3.5 h-3.5" />
                  {updatingPrice ? 'Saving...' : 'Update'}
                </button>
              </form>
            </div>

            {/* Price History Log */}
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-800">Price History</span>
                <span className="text-[10px] text-slate-500">
                  {historyList.length} recorded
                </span>
              </div>

              {historyList.length > 0 ? (
                <div className="space-y-1 max-h-28 overflow-y-auto custom-scrollbar">
                  {historyList.map((h, i) => (
                    <div
                      key={i}
                      className="bg-white px-2 py-1 rounded text-xs flex items-center justify-between border border-slate-200/60"
                    >
                      <span className="text-slate-500 text-[11px]">
                        {h.date || h.effective_date || `Recorded #${i + 1}`}
                      </span>
                      <span className="font-bold text-slate-900">
                        {currencySymbol}{Number(h.amount || h.cost || 0).toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 italic">
                  No previous price modifications logged.
                </p>
              )}
            </div>

            {/* Official Cancellation Steps */}
            {sub.cancel_steps && (
              <div className="bg-amber-50/70 border border-amber-200/80 rounded-xl p-3 space-y-1 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-amber-900">
                  <Info className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                  <span>Cancellation Playbook</span>
                </div>
                <p className="text-slate-700 text-[11px] leading-relaxed">
                  {sub.cancel_steps}
                </p>
              </div>
            )}
          </div>

          {/* Bottom Footer Actions */}
          <div className="p-4 border-t border-slate-200/80 bg-slate-50/90 shrink-0 space-y-2">
            {sub.cancel_url ? (
              <button
                type="button"
                onClick={handleOneTapCancel}
                className="w-full bg-red-600 hover:bg-red-700 text-white font-bold text-xs py-2 px-3 rounded-xl shadow-xs flex items-center justify-center gap-1.5 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                One-Tap Cancel Page
              </button>
            ) : (
              <div className="text-center text-[11px] text-slate-400">
                No direct cancel URL configured
              </div>
            )}

            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting}
              className="w-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 text-[11px] font-semibold py-1 rounded-lg transition-colors flex items-center justify-center gap-1"
            >
              <Trash2 className="w-3 h-3" />
              {deleting ? 'Removing...' : 'Delete Subscription'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
