import React from 'react';

export default function RenewalList({ renewals }) {
  if (!renewals || renewals.length === 0) {
    return <p className="text-gray-600">No renewals due in the next 14 days.</p>;
  }
  return (
    <div className="space-y-2">
      <h2 className="text-xl font-semibold mb-2">Renewals (Next 14 Days)</h2>
      <ul className="divide-y">
        {renewals.map(r => {
          const days = r.days_until;
          let bg = 'bg-green-100 text-green-800'; // default low urgency
          if (days <= 0) bg = 'bg-red-100 text-red-800';
          else if (days <= 3) bg = 'bg-orange-100 text-orange-800';
          else if (days <= 14) bg = 'bg-yellow-100 text-yellow-800';
          return (
            <li key={r.id} className={`p-3 rounded ${bg}`}>
              <div className="flex justify-between items-center">
                <span className="font-medium">{r.name}</span>
                <span className="text-sm">${r.cost.toFixed(2)} – due in {days} day{days !== 1 ? 's' : ''}</span>
              </div>
              <div className="text-xs text-gray-600">{r.next_renewal_date}</div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
