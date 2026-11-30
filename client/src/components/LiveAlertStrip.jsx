import React, { useState } from 'react';
import {
  AlertTriangle,
  TrendingUp,
  Mail,
  MessageCircle,
  ExternalLink,
  CheckCircle2,
  ShieldCheck,
  Check,
  ChevronRight,
  Info,
  X,
  Sparkles,
} from 'lucide-react';
import { playPop, playAlert, playSuccess } from '../utils/soundEffects.js';

export default function LiveAlertStrip({
  priceHikes = [],
  renewals = [],
  refresh,
  subscriptionsCount,
  currencySymbol = '$',
}) {
  // If user has 0 subscriptions, show welcoming onboarding tip
  if (subscriptionsCount === 0) {
    return (
      <div className="bg-white/80 backdrop-blur-md border border-indigo-100/90 shadow-2xs rounded-xl px-3.5 py-2 flex items-center justify-between text-xs text-slate-700">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-indigo-600 shrink-0" />
          <span className="font-bold text-slate-800">Welcome to SubGuard:</span>
          <span className="text-slate-500 text-[11px] hidden sm:inline">
            Add your first subscription or paste a receipt to activate price-hike & renewal alerts.
          </span>
        </div>
        <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-full shrink-0">
          Ready
        </span>
      </div>
    );
  }
  // Filter out any subscription where reviewed_cycle is truthy (1 or true)
  const urgentRenewals = renewals.filter(
    (r) =>
      !r.reviewed_cycle &&
      (r.is_trial || (r.days_until !== undefined && r.days_until <= 7))
  );

  const [hikeIndex, setHikeIndex] = useState(0);
  const [renewalIndex, setRenewalIndex] = useState(0);
  const [toast, setToast] = useState(null);
  const [sendingChannel, setSendingChannel] = useState(null);
  const [dismissedReviewed, setDismissedReviewed] = useState(false);

  // Safely bound indices
  const currentHike =
    priceHikes.length > 0
      ? priceHikes[hikeIndex % priceHikes.length]
      : null;

  const currentRenewal =
    urgentRenewals.length > 0
      ? urgentRenewals[renewalIndex % urgentRenewals.length]
      : null;

  const showToast = (message, mode = 'info') => {
    setToast({ message, mode });
    setTimeout(() => {
      setToast(null);
    }, 4500);
  };

  // Fixed Keep Button: calls PUT /api/subscriptions/:id with { reviewed_cycle: 1 }
  const handleKeep = async (id) => {
    playPop();
    try {
      const res = await fetch(`/api/subscriptions/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reviewed_cycle: 1 }),
      });
      if (res.ok) {
        playSuccess();
        showToast('Subscription kept! Renewal cycle marked as reviewed.', 'success');
        if (refresh) refresh();
      }
    } catch (e) {
      console.error('Keep cycle error:', e);
      showToast('Error keeping subscription.', 'error');
    }
  };

  const handleCancelClick = (url) => {
    playAlert();
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  // Direct Email & WhatsApp alert dispatch
  const handleSendAlert = async (subscription, channel = 'email') => {
    playPop();
    setSendingChannel(channel);

    try {
      const res = await fetch('/api/subscriptions/send-alert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subscriptionId: subscription.id,
          type: 'PRICE_HIKE',
          channel,
        }),
      });

      const data = await res.json();

      if (data.mode === 'direct') {
        playSuccess();
        showToast(data.message || `${channel === 'email' ? 'Email' : 'WhatsApp'} sent directly!`, 'success');
      } else {
        // Local mode fallback
        showToast(
          data.message || `Local mode: Add credentials to server/.env for direct sending`,
          'info'
        );
        const link = channel === 'email' ? data.mailto_link : data.whatsapp_link;
        if (link) {
          window.open(link, '_blank', 'noopener,noreferrer');
        }
      }
      if (refresh) refresh();
    } catch (err) {
      console.error('Send alert error:', err);
      showToast(`Error sending ${channel} alert`, 'error');
    } finally {
      setSendingChannel(null);
    }
  };

  const cycleHike = () => {
    playPop();
    setHikeIndex((prev) => (prev + 1) % priceHikes.length);
  };

  const cycleRenewal = () => {
    playPop();
    setRenewalIndex((prev) => (prev + 1) % urgentRenewals.length);
  };

  return (
    <div className="shrink-0 space-y-1.5">
      {/* Dynamic Toast Feedback Bar */}
      {toast && (
        <div
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center justify-between shadow-xs transition-all ${
            toast.mode === 'success'
              ? 'bg-emerald-600 text-white'
              : toast.mode === 'error'
              ? 'bg-red-600 text-white'
              : 'bg-indigo-600 text-white'
          }`}
        >
          <div className="flex items-center gap-1.5 truncate">
            <Info className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{toast.message}</span>
          </div>
          <button
            onClick={() => setToast(null)}
            className="text-white/80 hover:text-white text-[11px] ml-2 shrink-0 underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ONE Compact 2-Column Grid Row */}
      <div className={`grid grid-cols-1 ${currentRenewal || !dismissedReviewed ? 'lg:grid-cols-2' : ''} gap-2.5`}>
        {/* Left Column: Top Crimson Red Price-Hike Alert */}
        {currentHike ? (
          (() => {
            const prevCostNum = Number(
              currentHike.previous_cost ?? currentHike.previousCost ?? currentHike.old ?? 0
            );
            const currCostNum = Number(
              currentHike.cost ?? currentHike.currentCost ?? currentHike.new ?? 0
            );
            const diffNum = currCostNum - prevCostNum;
            const pctJump =
              prevCostNum > 0
                ? Math.round((diffNum / prevCostNum) * 100)
                : 100;

            return (
              <div className="bg-red-600 text-white shadow-xs rounded-xl px-3 py-2 flex items-center justify-between text-xs font-medium gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="flex h-2 w-2 relative shrink-0">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-white"></span>
                  </span>
                  <TrendingUp className="w-3.5 h-3.5 shrink-0 text-white" />
                  <div className="truncate">
                    <span className="font-extrabold">{currentHike.name}</span>
                    <span className="opacity-90 ml-1.5">
                      {currencySymbol}{prevCostNum.toFixed(2)} → {currencySymbol}{currCostNum.toFixed(2)}
                    </span>
                    <span className="ml-1.5 bg-red-700/90 text-white font-extrabold px-1.5 py-0.2 rounded text-[10px]">
                      +{pctJump}%
                    </span>
                  </div>

                  {priceHikes.length > 1 && (
                    <button
                      onClick={cycleHike}
                      title="Next price hike alert"
                      className="bg-white/20 hover:bg-white/30 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0 flex items-center gap-0.5"
                    >
                      +{priceHikes.length - 1} more
                      <ChevronRight className="w-2.5 h-2.5" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                  <button
                    onClick={() => handleSendAlert(currentHike, 'email')}
                    disabled={sendingChannel === 'email'}
                    className="bg-white text-red-700 hover:bg-red-50 text-[11px] font-bold px-2 py-1 rounded-lg flex items-center gap-1 shadow-2xs transition-colors"
                  >
                    <Mail className="w-3 h-3" />
                    Email
                  </button>
                  <button
                    onClick={() => handleSendAlert(currentHike, 'whatsapp')}
                    disabled={sendingChannel === 'whatsapp'}
                    className="bg-white text-red-700 hover:bg-red-50 text-[11px] font-bold px-2 py-1 rounded-lg flex items-center gap-1 shadow-2xs transition-colors"
                  >
                    <MessageCircle className="w-3 h-3" />
                    WhatsApp
                  </button>
                  {currentHike.cancel_url && (
                    <button
                      onClick={() => handleCancelClick(currentHike.cancel_url)}
                      className="bg-red-900 hover:bg-black text-white text-[11px] font-bold px-2 py-1 rounded-lg flex items-center gap-1 transition-colors"
                    >
                      <ExternalLink className="w-3 h-3" />
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            );
          })()
        ) : (
          <div className="bg-white/80 backdrop-blur-md border border-slate-200/80 shadow-2xs rounded-xl px-3 py-2 flex items-center justify-between text-xs text-slate-700">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="font-bold text-slate-800">Price Sentinel Nominal:</span>
              <span className="text-slate-500 text-[11px] hidden sm:inline">
                All subscriptions billed at verified baseline rates.
              </span>
            </div>
            <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full shrink-0">
              No Hikes
            </span>
          </div>
        )}

        {/* Right Column: Top Amber Renewal / Trial Card */}
        {currentRenewal ? (
          <div className="bg-amber-500 text-slate-950 shadow-xs rounded-xl px-3 py-2 flex items-center justify-between text-xs font-medium gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-950 shrink-0" />
              <div className="truncate">
                <span className="font-extrabold">{currentRenewal.name}</span>
                <span className="ml-1.5 opacity-90">
                  {currentRenewal.is_trial
                    ? 'Free Trial Ending'
                    : `renews in ${currentRenewal.days_until ?? 0}d`}{' '}
                  ({currencySymbol}{Number(currentRenewal.cost ?? currentRenewal.amount ?? 0).toFixed(2)})
                </span>
              </div>

              {urgentRenewals.length > 1 && (
                <button
                  onClick={cycleRenewal}
                  title="Next upcoming renewal"
                  className="bg-amber-600 hover:bg-amber-700 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0 flex items-center gap-0.5"
                >
                  +{urgentRenewals.length - 1} more
                  <ChevronRight className="w-2.5 h-2.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0 ml-auto">
              <button
                onClick={() => handleKeep(currentRenewal.id)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold px-2.5 py-1 rounded-lg flex items-center gap-1 shadow-2xs transition-colors"
              >
                <CheckCircle2 className="w-3 h-3" />
                Keep
              </button>
              {currentRenewal.cancel_url && (
                <button
                  onClick={() => handleCancelClick(currentRenewal.cancel_url)}
                  className="bg-slate-900 hover:bg-black text-white text-[11px] font-bold px-2 py-1 rounded-lg flex items-center gap-1 transition-colors"
                >
                  <ExternalLink className="w-3 h-3" />
                  Cancel
                </button>
              )}
            </div>
          </div>
        ) : !dismissedReviewed ? (
          <div className="bg-white/80 backdrop-blur-md border border-emerald-200/70 shadow-2xs rounded-xl px-3 py-2 flex items-center justify-between text-xs text-slate-700">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="font-bold text-slate-800">All Cycles Reviewed:</span>
              <span className="text-slate-500 text-[11px] hidden sm:inline">
                No unreviewed renewals due in the next 7 days.
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full select-none flex items-center gap-1">
                <Check className="w-2.5 h-2.5" />
                Up to date
              </span>
              <button
                type="button"
                onClick={() => {
                  playPop();
                  setDismissedReviewed(true);
                }}
                title="Dismiss for this session"
                aria-label="Dismiss banner"
                className="text-slate-400 hover:text-slate-700 hover:bg-slate-100 p-0.5 rounded transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
