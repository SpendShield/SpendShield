import React from 'react';

export default function PriceHikeBanner({ hikes }) {
  return (
    <div className="bg-red-600 text-white rounded-2xl p-4">
      <h3 className="text-lg font-semibold mb-2">Price‑Hike Alerts</h3>
      {hikes.map((h) => (
        <div key={h.id} className="flex items-center justify-between mb-2">
          <div>
            <span className="font-medium">{h.name}</span> increased from ${h.old?.toFixed(2)} to ${h.new?.toFixed(2)}
          </div>
          <div className="space-x-2">
            {h.mailto_link && (
              <a href={h.mailto_link} target="_blank" rel="noopener noreferrer" className="bg-white text-red-600 hover:bg-gray-200 px-3 py-1 rounded">
                Email
              </a>
            )}
            {h.whatsapp_link && (
              <a href={h.whatsapp_link} target="_blank" rel="noopener noreferrer" className="bg-white text-red-600 hover:bg-gray-200 px-3 py-1 rounded">
                WhatsApp
              </a>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
