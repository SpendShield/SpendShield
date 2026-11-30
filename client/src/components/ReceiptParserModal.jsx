import React, { useState } from 'react';
import axios from 'axios';
import { FileText, Sparkles, X, Check, AlertCircle, Wand2 } from 'lucide-react';
import { playPop, playSuccess } from '../utils/soundEffects.js';

export default function ReceiptParserModal({ isOpen, onClose, onParsed }) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isModalOpen = isOpen !== undefined ? isOpen : internalOpen;

  const [raw, setRaw] = useState('');
  const [parsed, setParsed] = useState(null);
  const [parsing, setParsing] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState(null);

  const handleClose = () => {
    playPop();
    if (onClose) onClose();
    else setInternalOpen(false);
  };

  const handleParse = async () => {
    if (!raw.trim()) return;
    playPop();
    setParsing(true);
    setError(null);

    try {
      const res = await axios.post('/api/subscriptions/parse-receipt', { rawText: raw });
      setParsed(res.data.parsed);
      playSuccess();
    } catch (e) {
      console.error(e);
      setError('Failed to extract subscription details from receipt.');
    } finally {
      setParsing(false);
    }
  };

  const handleCreate = async () => {
    if (!parsed) return;
    playPop();
    setCreating(true);

    try {
      await axios.post('/api/subscriptions', {
        ...parsed,
        cost: parseFloat(parsed.cost) || 0,
        auto_renew: true,
      });
      playSuccess();
      setParsed(null);
      setRaw('');
      handleClose();
      if (onParsed) onParsed();
    } catch (e) {
      console.error('Create from receipt failed', e);
      setError('Failed to create subscription in database.');
    } finally {
      setCreating(false);
    }
  };

  if (!isModalOpen) return null;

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
              <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
                <FileText className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-extrabold text-slate-900 text-sm">
                  AI Receipt Parser
                </h3>
                <span className="text-xs text-slate-500 font-medium">
                  Paste invoice, email or receipt text to auto-extract details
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

          <textarea
            rows={6}
            className="w-full text-xs font-mono p-3 rounded-xl border border-slate-200 bg-white/90 text-slate-900 focus:outline-none focus:ring-1 focus:ring-indigo-500 placeholder-slate-400 mb-3"
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            placeholder="e.g. Thank you for your payment of $15.99 to Netflix for your Standard Plan renewing on Dec 15, 2026..."
          />

          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              disabled={parsing || !raw.trim()}
              onClick={handleParse}
              className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-xs px-3.5 py-1.5 rounded-lg flex items-center gap-1.5 shadow-2xs transition-colors"
            >
              <Wand2 className="w-3.5 h-3.5" />
              {parsing ? 'Parsing with AI...' : 'Parse Receipt'}
            </button>

            <button
              type="button"
              onClick={handleClose}
              className="text-xs font-semibold text-slate-600 hover:text-slate-900 px-3 py-1.5 rounded-lg hover:bg-slate-100 transition-colors"
            >
              Cancel
            </button>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-xs px-3 py-2 rounded-xl mb-3 flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {parsed && (
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                <span className="flex items-center gap-1">
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  Extracted Subscription Fields
                </span>
                <span className="text-[10px] text-indigo-600 font-semibold bg-indigo-50 px-2 py-0.5 rounded-full">
                  AI Ready
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                {Object.entries(parsed).map(([k, v]) => (
                  <div key={k} className="bg-white p-2 rounded-lg border border-slate-200/60">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">
                      {k}
                    </span>
                    <span className="font-semibold text-slate-800 truncate block">
                      {v?.toString() || '—'}
                    </span>
                  </div>
                ))}
              </div>

              <button
                type="button"
                disabled={creating}
                onClick={handleCreate}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs py-2 px-3 rounded-xl shadow-xs flex items-center justify-center gap-1.5 transition-colors mt-2"
              >
                <Check className="w-3.5 h-3.5" />
                {creating ? 'Saving to SubGuard...' : 'Add as Active Subscription'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
