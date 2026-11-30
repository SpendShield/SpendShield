import React from 'react';

export default function MetricsDashboard({ data }) {
  const { totalMonthly, totalAnnual, activeCount, upcomingRenewals } = data;
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
      <div className="p-4 bg-white rounded shadow">
        <h2 className="text-lg font-medium">Monthly Spend</h2>
        <p className="text-2xl font-bold">${totalMonthly.toFixed(2)}</p>
      </div>
      <div className="p-4 bg-white rounded shadow">
        <h2 className="text-lg font-medium">Annual Spend</h2>
        <p className="text-2xl font-bold">${totalAnnual.toFixed(2)}</p>
      </div>
      <div className="p-4 bg-white rounded shadow">
        <h2 className="text-lg font-medium">Active Subscriptions</h2>
        <p className="text-2xl font-bold">{activeCount}</p>
        <p className="text-sm text-gray-600">Next 14‑day renewals: {upcomingRenewals.length}</p>
      </div>
    </div>
  );
}
