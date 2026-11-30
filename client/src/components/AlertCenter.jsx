import React, { useState, useEffect } from 'react';
import {
  Mail,
  MessageCircle,
  Bell,
  Send,
  Save,
  CheckCircle2,
  Clock,
  ExternalLink,
  Info,
  MapPin,
} from 'lucide-react';
import { playPop, playSuccess } from '../utils/soundEffects.js';

// Helper to auto-sync alert log timestamps to user's exact detected local timezone
export function formatLocalTime(ts, timeZone) {
  if (!ts) return 'Just now';
  try {
    let isoString = String(ts).trim();
    // Handle older SQLite timestamps missing a Z (YYYY-MM-DD HH:MM:SS)
    if (isoString.includes(' ') && !isoString.includes('T')) {
      isoString = isoString.replace(' ', 'T') + 'Z';
    } else if (
      isoString.includes('T') &&
      !isoString.endsWith('Z') &&
      !isoString.includes('+') &&
      !isoString.slice(10).includes('-')
    ) {
      isoString += 'Z';
    }

    const d = new Date(isoString);
    if (isNaN(d.getTime())) return ts;

    // Format using selected or detected timezone
    const formatOpts = {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    };
    if (timeZone) {
      formatOpts.timeZone = timeZone;
    }

    return d.toLocaleString(undefined, formatOpts);
  } catch (e) {
    return ts;
  }
}

// Fallback place label using short timezone abbreviation
const getFallbackPlace = () => {
  try {
    return (
      new Intl.DateTimeFormat(undefined, { timeZoneName: 'short' })
        .formatToParts(new Date())
        .find((p) => p.type === 'timeZoneName')?.value || 'Local'
    );
  } catch (e) {
    return 'Local';
  }
};

export default function AlertCenter({
  settings,
  logs = [],
  refresh,
  selectedPlace,
  onOpenPlacePicker,
}) {
  const [email, setEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [enablePriceHike, setEnablePriceHike] = useState(true);
  const [enable7Day, setEnable7Day] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);
  const [activeDispatchId, setActiveDispatchId] = useState(null);

  // User's detected city/place (cached in sessionStorage)
  const [userPlace, setUserPlace] = useState(() => {
    try {
      return sessionStorage.getItem('subguard_user_place') || getFallbackPlace();
    } catch (e) {
      return getFallbackPlace();
    }
  });

  const displayPlace = selectedPlace?.city || selectedPlace?.label || userPlace;
  const activeTimeZone = selectedPlace?.timeZone;

  // Live local clock string
  const [liveTime, setLiveTime] = useState(() => {
    const opts = {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    };
    if (activeTimeZone) {
      opts.timeZone = activeTimeZone;
    }
    return new Date().toLocaleTimeString(undefined, opts);
  });

  // 1. Detect user's city silently via ipwho.is (no GPS popup) and cache in sessionStorage
  useEffect(() => {
    if (selectedPlace) return; // Prop takes priority

    const cached = (() => {
      try {
        return sessionStorage.getItem('subguard_user_place');
      } catch (e) {
        return null;
      }
    })();

    if (cached) {
      setUserPlace(cached);
      return;
    }

    let isMounted = true;
    fetch('https://ipwho.is/')
      .then((res) => res.json())
      .then((data) => {
        if (!isMounted) return;
        if (data && data.success && data.city) {
          const place = data.city;
          setUserPlace(place);
          try {
            sessionStorage.setItem('subguard_user_place', place);
          } catch (e) {
            // ignore
          }
        }
      })
      .catch((err) => {
        console.debug('City lookup fallback to timezone abbreviation:', err);
      });

    return () => {
      isMounted = false;
    };
  }, [selectedPlace]);

  // 2. Live Local Clock: update every second (1000ms) with active timezone
  useEffect(() => {
    const updateClock = () => {
      const opts = {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      };
      if (activeTimeZone) {
        opts.timeZone = activeTimeZone;
      }
      setLiveTime(new Date().toLocaleTimeString(undefined, opts));
    };

    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, [activeTimeZone]);

  // Sync settings when loaded
  useEffect(() => {
    if (settings) {
      if (settings.email !== undefined) setEmail(settings.email || '');
      if (settings.whatsapp_number !== undefined)
        setWhatsapp(settings.whatsapp_number || '');
      if (settings.enable_price_hike !== undefined)
        setEnablePriceHike(Boolean(settings.enable_price_hike));
      if (settings.enable_7day !== undefined)
        setEnable7Day(Boolean(settings.enable_7day));
    }
  }, [settings]);

  const showStatus = (msg) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 4500);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    playPop();
    setSaving(true);
    setStatusMsg(null);

    try {
      const res = await fetch('/api/subscriptions/notification-settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          whatsapp_number: whatsapp,
          enable_price_hike: enablePriceHike ? 1 : 0,
          enable_7day: enable7Day ? 1 : 0,
        }),
      });

      if (res.ok) {
        playSuccess();
        showStatus('Notification settings saved successfully!');
        if (refresh) refresh();
      } else {
        showStatus('Failed to save settings.');
      }
    } catch (err) {
      console.error('Error saving notification settings:', err);
      showStatus('Error saving settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleSendTest = async () => {
    playPop();
    setTesting(true);
    setStatusMsg(null);

    try {
      const res = await fetch('/api/subscriptions/test-alert', {
        method: 'POST',
      });
      if (res.ok) {
        playSuccess();
        showStatus('Confirmation sent! Check your inbox or alerts log.');
        if (refresh) refresh();
      } else {
        showStatus('Confirmation request failed.');
      }
    } catch (err) {
      console.error('Error sending confirmation:', err);
      showStatus('Error sending confirmation.');
    } finally {
      setTesting(false);
    }
  };

  // Direct alert send via /api/subscriptions/send-alert
  const handleDispatchAlert = async (log, channel = 'email') => {
    playPop();
    setActiveDispatchId(`${log.id || 'log'}-${channel}`);

    try {
      const res = await fetch('/api/subscriptions/send-alert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subscriptionId: log.subscription_id,
          type: log.type || 'PRICE_HIKE',
          channel,
        }),
      });

      const data = await res.json();

      if (data.mode === 'direct') {
        playSuccess();
        showStatus(data.message || `${channel === 'email' ? 'Email' : 'WhatsApp'} sent directly!`);
      } else {
        showStatus(
          data.message || `Local mode: Add credentials to server/.env for direct sending`
        );
        const link = channel === 'email' ? data.mailto_link : data.whatsapp_link;
        if (link) {
          window.open(link, '_blank', 'noopener,noreferrer');
        }
      }
      if (refresh) refresh();
    } catch (err) {
      console.error('Dispatch alert error:', err);
      showStatus(`Error dispatching ${channel} alert`);
    } finally {
      setActiveDispatchId(null);
    }
  };

  return (
    <div className="space-y-3">
      {/* 1. Settings Form */}
      <form onSubmit={handleSave} className="space-y-2.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {/* Email input */}
          <div>
            <label className="text-[11px] font-bold text-slate-700 block mb-0.5">
              Notification Email
            </label>
            <div className="relative">
              <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                placeholder="user@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full text-xs pl-8 pr-2 py-1.5 rounded-lg border border-slate-200 bg-white/90 text-slate-900 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 placeholder-slate-400"
              />
            </div>
          </div>

          {/* WhatsApp input */}
          <div>
            <label className="text-[11px] font-bold text-slate-700 block mb-0.5">
              WhatsApp Number
            </label>
            <div className="relative">
              <MessageCircle className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="tel"
                placeholder="+14155552671"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                className="w-full text-xs pl-8 pr-2 py-1.5 rounded-lg border border-slate-200 bg-white/90 text-slate-900 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 placeholder-slate-400"
              />
            </div>
          </div>
        </div>

        {/* Toggles */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 bg-slate-50/70 border border-slate-200/80 rounded-xl p-2 text-xs">
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={enablePriceHike}
              onChange={(e) => {
                playPop();
                setEnablePriceHike(e.target.checked);
              }}
              className="w-3.5 h-3.5 rounded text-red-600 focus:ring-red-500 border-slate-300"
            />
            <span className="font-semibold text-slate-800">
              Instant Red Price-Hikes
            </span>
          </label>

          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={enable7Day}
              onChange={(e) => {
                playPop();
                setEnable7Day(e.target.checked);
              }}
              className="w-3.5 h-3.5 rounded text-amber-600 focus:ring-amber-500 border-slate-300"
            />
            <span className="font-semibold text-slate-800">
              7-Day Renewal Warnings
            </span>
          </label>
        </div>

        {/* Actions row */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={saving}
              className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs px-3 py-1.5 rounded-lg flex items-center gap-1.5 shadow-2xs transition-colors"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : 'Save Settings'}
            </button>

            <button
              type="button"
              onClick={handleSendTest}
              disabled={testing}
              className="bg-slate-800 hover:bg-slate-900 text-white font-semibold text-xs px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 shadow-2xs transition-colors"
            >
              <Send className="w-3 h-3 text-indigo-300" />
              {testing ? 'Sending...' : 'Check Email Confirmation'}
            </button>
          </div>

          {statusMsg && (
            <span
              className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md truncate max-w-xs"
              title={statusMsg}
            >
              {statusMsg}
            </span>
          )}
        </div>
      </form>

      {/* 2. Compact Recent Alerts Log with Direct Send Buttons */}
      <div className="border-t border-slate-100 pt-2">
        <div className="flex items-center justify-between mb-1.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
            <Bell className="w-3.5 h-3.5 text-indigo-600" />
            <span>Recent Alerts Log</span>
            <button
              type="button"
              onClick={onOpenPlacePicker}
              className="text-[10px] font-bold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 border border-slate-200/80 px-2 py-0.5 rounded-full flex items-center gap-1 select-none shadow-2xs transition-colors cursor-pointer"
              title={`Live local time in ${displayPlace}. Click to change location.`}
            >
              <MapPin className="w-2.5 h-2.5 text-indigo-600 shrink-0" />
              <span>{displayPlace} • {liveTime}</span>
            </button>
          </div>
          <span className="text-[10px] text-slate-500">
            {logs.length} logged
          </span>
        </div>

        <div className="max-h-36 overflow-y-auto custom-scrollbar space-y-1.5 pr-0.5">
          {logs.length === 0 ? (
            <div className="py-4 text-center text-xs text-slate-400">
              No alerts logged yet. Hit "Check Email Confirmation" to test dispatch.
            </div>
          ) : (
            logs.map((log, idx) => {
              const isEmailSending = activeDispatchId === `${log.id || idx}-email`;
              const isWaSending = activeDispatchId === `${log.id || idx}-whatsapp`;

              return (
                <div
                  key={log.id || idx}
                  className="bg-slate-50 border border-slate-200/70 rounded-lg p-2 text-xs flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`text-[9px] font-extrabold uppercase px-1 rounded ${
                          log.type === 'PRICE_HIKE'
                            ? 'bg-red-600 text-white'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {log.type || 'ALERT'}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {formatLocalTime(log.timestamp, activeTimeZone)}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-700 font-medium truncate mt-0.5">
                      {log.content || log.message || 'Subscription Alert'}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => handleDispatchAlert(log, 'email')}
                      disabled={isEmailSending}
                      title="Send Direct Email (or open client)"
                      className="text-[10px] font-bold text-indigo-700 hover:text-indigo-900 bg-indigo-50 hover:bg-indigo-100 px-1.5 py-0.5 rounded flex items-center gap-0.5 transition-colors border border-indigo-200/60"
                    >
                      <Mail className="w-2.5 h-2.5" />
                      {isEmailSending ? '...' : 'Email'}
                    </button>

                    <button
                      onClick={() => handleDispatchAlert(log, 'whatsapp')}
                      disabled={isWaSending}
                      title="Send Direct WhatsApp (or open chat)"
                      className="text-[10px] font-bold text-emerald-800 hover:text-emerald-950 bg-emerald-50 hover:bg-emerald-100 px-1.5 py-0.5 rounded flex items-center gap-0.5 transition-colors border border-emerald-200/60"
                    >
                      <MessageCircle className="w-2.5 h-2.5" />
                      {isWaSending ? '...' : 'WhatsApp'}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
