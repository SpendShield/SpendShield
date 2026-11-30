import React, { useState } from 'react';
import axios from 'axios';

export default function AddSubscriptionForm({ onAdded }) {
  const [form, setForm] = useState({
    name: '',
    category: '',
    cost: '',
    currency: 'USD',
    billing_cycle: 'monthly',
    next_renewal_date: '',
    website_url: '',
    notes: ''
  });
  const [open, setOpen] = useState(false);

  const handleChange = e => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async e => {
    e.preventDefault();
    try {
      await axios.post('/api/subscriptions', {
        ...form,
        cost: parseFloat(form.cost),
        auto_renew: true,
      });
      setForm({
        name: '',
        category: '',
        cost: '',
        currency: 'USD',
        billing_cycle: 'monthly',
        next_renewal_date: '',
        website_url: '',
        notes: ''
      });
      setOpen(false);
      if (onAdded) onAdded();
    } catch (err) {
      console.error('Add subscription failed', err);
    }
  };

  return (
    <div>
      <button className="px-4 py-2 bg-blue-600 text-white rounded" onClick={() => setOpen(true)}>
        + New Subscription
      </button>

      {open && (
        <div className="fixed inset-0 bg-black bg-opacity-30 flex items-center justify-center">
          <div className="bg-white p-6 rounded shadow max-w-md w-full">
            <h2 className="text-xl font-semibold mb-4">Add Subscription</h2>
            <form onSubmit={handleSubmit} className="space-y-3">
              <input name="name" placeholder="Name" value={form.name} onChange={handleChange} className="w-full border p-2" required />
              <input name="category" placeholder="Category" value={form.category} onChange={handleChange} className="w-full border p-2" />
              <input name="cost" type="number" step="0.01" placeholder="Cost" value={form.cost} onChange={handleChange} className="w-full border p-2" required />
              <select name="currency" value={form.currency} onChange={handleChange} className="w-full border p-2">
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
              </select>
              <select name="billing_cycle" value={form.billing_cycle} onChange={handleChange} className="w-full border p-2">
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="quarterly">Quarterly</option>
                <option value="yearly">Yearly</option>
              </select>
              <input name="next_renewal_date" type="date" value={form.next_renewal_date} onChange={handleChange} className="w-full border p-2" required />
              <input name="website_url" placeholder="Website URL" value={form.website_url} onChange={handleChange} className="w-full border p-2" />
              <textarea name="notes" placeholder="Notes" value={form.notes} onChange={handleChange} className="w-full border p-2" rows={3} />
              <div className="flex justify-end space-x-2 mt-4">
                <button type="button" onClick={() => setOpen(false)} className="px-3 py-1 border rounded">Cancel</button>
                <button type="submit" className="px-3 py-1 bg-green-600 text-white rounded">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
