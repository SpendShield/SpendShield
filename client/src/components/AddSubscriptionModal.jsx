import React, { useState, useEffect } from 'react';
import { X, Plus, Save, Sparkles, CreditCard, Calendar, Link, FileText, CheckCircle2 } from 'lucide-react';
import { playPop, playSuccess } from '../utils/soundEffects.js';

export default function AddSubscriptionModal({
  isOpen,
  onClose,
  onAdded,
  defaultCurrency = 'USD',
  currencySymbol = '$',
}) {
  if (!isOpen) return null;

  const [form, setForm] = useState({
    name: '',
    category: 'Entertainment',
    cost: '',
    currency: defaultCurrency || 'USD',
    billing_cycle: 'monthly',
    next_renewal_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    payment_method: 'Credit Card',
    cancel_url: '',
    cancel_steps: '',
    usage_level: 'High',
    is_trial: false,
    item_type: 'subscription',
    website_url: '',
    notes: '',
  });

  useEffect(() => {
    if (isOpen) {
      setForm((prev) => ({
        ...prev,
        currency: defaultCurrency || 'USD',
      }));
    }
  }, [isOpen, defaultCurrency]);

  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleClose = () => {
    playPop();
    onClose();
  };

  const handleTypeToggle = (type) => {
    playPop();
    setForm((prev) => ({
      ...prev,
      item_type: type,
      category: type === 'bill' && prev.category === 'Entertainment' ? 'Utilities' : prev.category,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    playPop();
    setSubmitting(true);

    try {
      const res = await fetch('/api/subscriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          cost: parseFloat(form.cost) || 0,
          is_trial: form.item_type === 'bill' ? 0 : (form.is_trial ? 1 : 0),
          auto_renew: true,
          item_type: form.item_type || 'subscription',
        }),
      });

      if (res.ok) {
        playSuccess();
        onClose();
        if (onAdded) onAdded();
      }
    } catch (err) {
      console.error('Failed to add subscription/bill:', err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto" role="dialog" aria-modal="true">
      {/* Backdrop */}
      <div
        onClick={handleClose}
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity duration-200"
      />

      <div className="min-h-full flex items-center justify-center p-4">
        <div className="relative w-full max-w-lg bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl border border-white/80 p-5 overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
            <div className="flex items-center gap-2">
              <div className={`w-8 h-8 rounded-xl text-white flex items-center justify-center transition-colors ${form.item_type === 'bill' ? 'bg-amber-600' : 'bg-indigo-600'}`}>
                <Plus className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-extrabold text-slate-900 text-sm">
                  {form.item_type === 'bill' ? 'Add Recurring Bill' : 'Add New Subscription'}
                </h3>
                <span className="text-xs text-slate-500 font-medium">
                  {form.item_type === 'bill'
                    ? 'Track electricity, rent, Wi-Fi, and recurring payments'
                    : 'Track price hikes, upcoming renewals, and cancel steps'}
                </span>
              </div>
            </div>

            <button
              onClick={handleClose}
              className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Segmented Toggle for Subscription vs Bill */}
          <div className="bg-slate-100 p-1 rounded-xl flex gap-1 mb-3.5 border border-slate-200/60">
            <button
              type="button"
              onClick={() => handleTypeToggle('subscription')}
              className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition-all duration-150 flex items-center justify-center gap-1.5 ${
                form.item_type === 'subscription'
                  ? 'bg-white text-indigo-600 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>Subscription</span>
            </button>
            <button
              type="button"
              onClick={() => handleTypeToggle('bill')}
              className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition-all duration-150 flex items-center justify-center gap-1.5 ${
                form.item_type === 'bill'
                  ? 'bg-white text-amber-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Recurring Bill</span>
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-0.5">
                  {form.item_type === 'bill' ? 'Bill / Payee Name *' : 'Service Name *'}
                </label>
                <input
                  name="name"
                  required
                  placeholder={form.item_type === 'bill' ? 'e.g. Electricity, Rent, Wi-Fi' : 'e.g. Netflix, Spotify'}
                  value={form.name}
                  onChange={handleChange}
                  className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-medium text-slate-900 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-0.5">
                  Category
                </label>
                <select
                  name="category"
                  value={form.category}
                  onChange={handleChange}
                  className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-medium text-slate-900 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="Utilities">Utilities & Bills</option>
                  <option value="Entertainment">Entertainment</option>
                  <option value="Music">Music & Audio</option>
                  <option value="Cloud Storage">Cloud Storage</option>
                  <option value="Productivity">Productivity</option>
                  <option value="AI & Software">AI & Software</option>
                  <option value="Shopping & Delivery">Shopping & Delivery</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-0.5">
                  Amount ({currencySymbol}) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  name="cost"
                  placeholder="14.99"
                  value={form.cost}
                  onChange={handleChange}
                  className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-medium text-slate-900 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-0.5">
                  Billing Cycle
                </label>
                <select
                  name="billing_cycle"
                  value={form.billing_cycle}
                  onChange={handleChange}
                  className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-medium text-slate-900 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="monthly">Monthly</option>
                  <option value="yearly">Yearly</option>
                  <option value="quarterly">Quarterly</option>
                  <option value="weekly">Weekly</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-0.5">
                  {form.item_type === 'bill' ? 'Next Due Date *' : 'Next Renewal Date *'}
                </label>
                <input
                  type="date"
                  required
                  name="next_renewal_date"
                  value={form.next_renewal_date}
                  onChange={handleChange}
                  className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-medium text-slate-900 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className={`grid gap-2.5 ${form.item_type === 'bill' ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-0.5">
                  Payment Method
                </label>
                <input
                  name="payment_method"
                  placeholder="e.g. Visa ••4242, Bank Auto-Debit"
                  value={form.payment_method}
                  onChange={handleChange}
                  className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-medium text-slate-900 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              {form.item_type !== 'bill' && (
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-0.5">
                    Usage Level
                  </label>
                  <select
                    name="usage_level"
                    value={form.usage_level}
                    onChange={handleChange}
                    className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-medium text-slate-900 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  >
                    <option value="High">High (Daily / Frequent)</option>
                    <option value="Medium">Medium (Weekly)</option>
                    <option value="Low">Low (Rarely used - cut candidate)</option>
                  </select>
                </div>
              )}
            </div>

            {form.item_type !== 'bill' && (
              <>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-0.5">
                    Official Cancellation URL
                  </label>
                  <input
                    type="url"
                    name="cancel_url"
                    placeholder="https://service.com/account/cancel"
                    value={form.cancel_url}
                    onChange={handleChange}
                    className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-medium text-slate-900 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-0.5">
                    Cancellation Steps (Playbook)
                  </label>
                  <input
                    name="cancel_steps"
                    placeholder="e.g. Settings -> Subscriptions -> Cancel Plan"
                    value={form.cancel_steps}
                    onChange={handleChange}
                    className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-medium text-slate-900 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <label className="flex items-center gap-2 cursor-pointer text-xs">
                    <input
                      type="checkbox"
                      name="is_trial"
                      checked={form.is_trial}
                      onChange={handleChange}
                      className="w-3.5 h-3.5 rounded text-indigo-600 focus:ring-indigo-500 border-slate-300"
                    />
                    <span className="font-semibold text-slate-800">
                      This is a Free Trial (Warn before conversion to paid)
                    </span>
                  </label>
                </div>
              </>
            )}

            {/* Modal Buttons */}
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={handleClose}
                className="text-xs font-semibold text-slate-600 hover:text-slate-900 px-3 py-1.5 rounded-lg hover:bg-slate-100 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className={`text-white font-bold text-xs px-4 py-1.5 rounded-lg flex items-center gap-1.5 shadow-xs transition-colors ${
                  form.item_type === 'bill' ? 'bg-amber-600 hover:bg-amber-700' : 'bg-indigo-600 hover:bg-indigo-700'
                }`}
              >
                <Save className="w-3.5 h-3.5" />
                {submitting
                  ? 'Saving...'
                  : form.item_type === 'bill'
                  ? 'Save Bill'
                  : 'Save Subscription'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
