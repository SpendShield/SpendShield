import React, { useState, useRef } from 'react';
import { Plus, Check, Sparkles, ChevronLeft, ChevronRight } from 'lucide-react';
import { playPop, playSuccess } from '../utils/soundEffects.js';

const TEMPLATES = [
  {
    name: 'Netflix',
    category: 'Entertainment',
    cost: 15.99,
    billing_cycle: 'monthly',
    cancel_url: 'https://www.netflix.com/cancel',
    cancel_steps: 'Account -> Membership & Billing -> Cancel Membership',
    payment_method: 'Auto-Pay Card',
    usage_level: 'High',
    color: 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100 hover:border-red-300',
  },
  {
    name: 'Spotify',
    category: 'Music',
    cost: 9.99,
    billing_cycle: 'monthly',
    cancel_url: 'https://www.spotify.com/account/cancel',
    cancel_steps: 'Account Overview -> Your Plan -> Change Plan -> Cancel Premium',
    payment_method: 'Credit Card',
    usage_level: 'High',
    color: 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100 hover:border-emerald-300',
  },
  {
    name: 'Amazon Prime',
    category: 'Shopping',
    cost: 14.99,
    billing_cycle: 'monthly',
    cancel_url: 'https://www.amazon.com/gp/primecentral',
    cancel_steps: 'Prime Central -> Manage Membership -> End Membership',
    payment_method: 'Debit Card',
    usage_level: 'Medium',
    color: 'bg-sky-50 text-sky-700 border-sky-200 hover:bg-sky-100 hover:border-sky-300',
  },
  {
    name: 'JioHotstar',
    category: 'Entertainment',
    cost: 9.99,
    billing_cycle: 'monthly',
    cancel_url: 'https://www.hotstar.com/account',
    cancel_steps: 'My Space -> Help & Settings -> Subscriptions -> Cancel',
    payment_method: 'UPI / NetBanking',
    usage_level: 'Medium',
    color: 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100 hover:border-blue-300',
  },
  {
    name: 'YouTube Premium',
    category: 'Entertainment',
    cost: 11.99,
    billing_cycle: 'monthly',
    cancel_url: 'https://www.youtube.com/paid_memberships',
    cancel_steps: 'Purchases & Memberships -> Manage Membership -> Deactivate',
    payment_method: 'Google Pay',
    usage_level: 'High',
    color: 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100 hover:border-rose-300',
  },
  {
    name: 'Google One',
    category: 'Cloud Storage',
    cost: 2.99,
    billing_cycle: 'monthly',
    cancel_url: 'https://one.google.com/settings',
    cancel_steps: 'Google One Settings -> Change Plan -> Cancel Membership',
    payment_method: 'Google Pay',
    usage_level: 'High',
    color: 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100 hover:border-amber-300',
  },
  {
    name: 'Apple iCloud',
    category: 'Cloud Storage',
    cost: 0.99,
    billing_cycle: 'monthly',
    cancel_url: 'https://support.apple.com/HT207594',
    cancel_steps: 'Settings -> Apple ID -> iCloud -> Manage Storage -> Downgrade',
    payment_method: 'Apple Pay',
    usage_level: 'High',
    color: 'bg-slate-100 text-slate-800 border-slate-300 hover:bg-slate-200',
  },
  {
    name: 'ChatGPT Plus',
    category: 'AI & Productivity',
    cost: 20.00,
    billing_cycle: 'monthly',
    cancel_url: 'https://chatgpt.com/#settings/Subscription',
    cancel_steps: 'Settings -> My Plan -> Manage My Subscription -> Cancel Plan',
    payment_method: 'Credit Card',
    usage_level: 'High',
    color: 'bg-teal-50 text-teal-700 border-teal-200 hover:bg-teal-100 hover:border-teal-300',
  },
  {
    name: 'Electricity',
    category: 'Utilities',
    cost: 65.00,
    billing_cycle: 'monthly',
    payment_method: 'Bank Auto-Debit',
    item_type: 'bill',
    color: 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100',
  },
  {
    name: 'Wi-Fi',
    category: 'Utilities',
    cost: 50.00,
    billing_cycle: 'monthly',
    payment_method: 'Credit Card',
    item_type: 'bill',
    color: 'bg-cyan-50 text-cyan-800 border-cyan-300 hover:bg-cyan-100',
  },
  {
    name: 'Rent',
    category: 'Utilities',
    cost: 1200.00,
    billing_cycle: 'monthly',
    payment_method: 'Direct Bank Transfer',
    item_type: 'bill',
    color: 'bg-violet-50 text-violet-800 border-violet-300 hover:bg-violet-100',
  },
  {
    name: 'Mobile Bill',
    category: 'Utilities',
    cost: 35.00,
    billing_cycle: 'monthly',
    payment_method: 'Auto-Pay',
    item_type: 'bill',
    color: 'bg-blue-50 text-blue-800 border-blue-300 hover:bg-blue-100',
  },
];

export default function QuickAddTemplates({ refresh, onSelectTemplate, currencySymbol = '$' }) {
  const [addingName, setAddingName] = useState(null);
  const scrollRef = useRef(null);

  const handleScroll = (direction) => {
    playPop();
    if (scrollRef.current) {
      scrollRef.current.scrollBy({
        left: direction === 'left' ? -180 : 180,
        behavior: 'smooth',
      });
    }
  };

  const handleAdd = async (template) => {
    playPop();
    setAddingName(template.name);

    try {
      const now = new Date();
      now.setMonth(now.getMonth() + 1);
      const nextRenewal = now.toISOString().split('T')[0];

      const res = await fetch('/api/subscriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: template.name,
          category: template.category,
          cost: template.cost,
          currency: 'USD',
          billing_cycle: template.billing_cycle,
          next_renewal_date: nextRenewal,
          payment_method: template.payment_method,
          cancel_url: template.cancel_url || null,
          cancel_steps: template.cancel_steps || null,
          usage_level: template.usage_level || 'Medium',
          item_type: template.item_type || 'subscription',
          is_trial: 0,
        }),
      });

      if (res.ok) {
        playSuccess();
        if (refresh) refresh();
      }
    } catch (e) {
      console.error('Quick add failed', e);
    } finally {
      setTimeout(() => setAddingName(null), 700);
    }
  };

  return (
    <div className="bg-white/80 backdrop-blur-md border border-white/70 shadow-sm rounded-2xl p-2.5 shrink-0">
      <div className="flex items-center justify-between mb-1.5 px-0.5">
        <div className="flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
          <span className="font-bold text-xs text-slate-800">
            Quick-Add Popular Services
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-slate-500">1-click auto-fill</span>
          <div className="flex items-center gap-1 pl-1">
            <button
              type="button"
              onClick={() => handleScroll('left')}
              title="Scroll left"
              aria-label="Scroll templates left"
              className="w-5 h-5 rounded-md bg-slate-100 hover:bg-slate-200 active:scale-90 text-slate-600 hover:text-slate-900 flex items-center justify-center transition-all border border-slate-200/80 shadow-2xs"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleScroll('right')}
              title="Scroll right"
              aria-label="Scroll templates right"
              className="w-5 h-5 rounded-md bg-slate-100 hover:bg-slate-200 active:scale-90 text-slate-600 hover:text-slate-900 flex items-center justify-center transition-all border border-slate-200/80 shadow-2xs"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Hidden scrollbar with smooth horizontal scrolling */}
      <div
        ref={scrollRef}
        className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1"
        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
      >
        {TEMPLATES.map((t) => {
          const isAdding = addingName === t.name;

          return (
            <button
              key={t.name}
              onClick={() => handleAdd(t)}
              disabled={isAdding}
              className={`shrink-0 flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-semibold border transition-all duration-150 shadow-2xs active:scale-95 ${t.color}`}
            >
              {isAdding ? (
                <Check className="w-3 h-3 text-emerald-600 animate-bounce" />
              ) : (
                <Plus className="w-3 h-3 opacity-70" />
              )}
              <span>{t.name}</span>
              <span className="opacity-80 font-normal">
                {currencySymbol}{t.cost < 1 ? t.cost.toFixed(2) : Math.round(t.cost)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
