import React from 'react';

export default function RenewalBanner({ renewals }) {
  // Filter renewals that are within 7 days or are trial
  const filtered = renewals.filter(r => r.is_trial || (r.days_until !== undefined && r.days_until <= 7));
  if (filtered.length === 0) return null;
  return (
    <div className="bg-amber-400 text-slate-900 rounded-2xl p-4">
      <h3 className="text-lg font-semibold mb-2">Upcoming Renewals / Trials</h3>
      {filtered.map(r => (
        <div key={r.id} className="flex items-center justify-between mb-2">
          <div>
            <span className="font-medium">{r.name}</span> {r.is_trial ? '(Trial)' : `in ${r.days_until} days`}
          </div>
          <div className="space-x-2">
            <button
              className="bg-green-600 hover:bg-green-700 text-white px-3 py-1 rounded"
              onClick={async () => {
                await fetch(`/api/subscriptions/${r.id}`, {
                  method: 'PUT',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ reviewed_cycle: true })
                });
                window.location.reload();
              }}
            >
              Keep
            </button>
            {r.cancel_url && (
              <a
                href={r.cancel_url}
                target="_blank"
                rel="noopener noreferrer"
                className="bg-red-600 hover:bg-red-700 text-white px-3 py-1 rounded"
              >
                Cancel
              </a>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
