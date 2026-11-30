import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import db from '../config/db.js';
import { getDashboardMetrics } from '../services/metricsService.js';
import { parseReceipt } from '../services/receiptParserService.js';
import {
  triggerAlert,
  checkRenewalsAndAlerts,
  sendDirectAlert,
} from '../services/notificationService.js';
import { authMiddleware } from '../middleware/authMiddleware.js';

const router = express.Router();

// -------------------------------------------------------------
// Protect ALL routes with authMiddleware
// -------------------------------------------------------------
router.use(authMiddleware);

function formatSubscription(s) {
  if (!s) return null;
  let priceHistory = [];
  if (s.price_history) {
    try {
      priceHistory =
        typeof s.price_history === 'string'
          ? JSON.parse(s.price_history)
          : s.price_history;
    } catch (e) {
      priceHistory = [];
    }
  }
  return {
    ...s,
    item_type: s.item_type || 'subscription',
    cost: Number(s.cost),
    previous_cost: s.previous_cost != null ? Number(s.previous_cost) : null,
    auto_renew: Boolean(s.auto_renew),
    is_trial: Boolean(s.is_trial),
    reviewed_cycle: Boolean(s.reviewed_cycle),
    price_history: priceHistory,
  };
}

// -------------------------------------------------------------
// Subscriptions List (Scoped by user_id)
// -------------------------------------------------------------
router.get('/', (req, res) => {
  try {
    const userId = req.user.id;
    const stmt = db.prepare('SELECT * FROM subscriptions WHERE user_id = ? ORDER BY next_renewal_date ASC');
    const subs = stmt.all(userId);
    res.json(subs.map(formatSubscription));
  } catch (err) {
    console.error('Error fetching subscriptions:', err);
    res.status(500).json({ error: err.message });
  }
});

// -------------------------------------------------------------
// Dashboard Metrics (Scoped by user_id)
// -------------------------------------------------------------
router.get('/dashboard', (req, res) => {
  try {
    const userId = req.user.id;
    const metrics = getDashboardMetrics(db, userId);
    res.json(metrics);
  } catch (err) {
    console.error('Dashboard metrics error:', err);
    res.status(500).json({ error: err.message });
  }
});

// -------------------------------------------------------------
// Notification Settings (Scoped by user_id)
// -------------------------------------------------------------
router.get('/notification-settings', (req, res) => {
  try {
    const userId = req.user.id;
    let settings = db
      .prepare('SELECT email, whatsapp_number, enable_price_hike, enable_7day FROM notification_settings WHERE user_id = ?')
      .get(userId);

    if (!settings) {
      // Auto-create for user
      db.prepare(`
        INSERT INTO notification_settings (user_id, email, whatsapp_number, enable_price_hike, enable_7day)
        VALUES (?, ?, '', 1, 1)
      `).run(userId, req.user.email);

      settings = {
        email: req.user.email,
        whatsapp_number: '',
        enable_price_hike: 1,
        enable_7day: 1,
      };
    }

    res.json({
      email: settings.email || req.user.email || '',
      whatsapp_number: settings.whatsapp_number || '',
      enable_price_hike: Boolean(settings.enable_price_hike),
      enable_7day: Boolean(settings.enable_7day),
    });
  } catch (err) {
    console.error('Error fetching notification settings:', err);
    res.status(500).json({ error: err.message });
  }
});

router.put('/notification-settings', (req, res) => {
  try {
    const userId = req.user.id;
    const { email, whatsapp_number, enable_price_hike, enable_7day } = req.body;

    const existing = db.prepare('SELECT id FROM notification_settings WHERE user_id = ?').get(userId);

    if (existing) {
      db.prepare(`
        UPDATE notification_settings
        SET email = COALESCE(@email, email),
            whatsapp_number = COALESCE(@whatsapp_number, whatsapp_number),
            enable_price_hike = COALESCE(@enable_price_hike, enable_price_hike),
            enable_7day = COALESCE(@enable_7day, enable_7day),
            updated_at = datetime('now')
        WHERE user_id = @user_id
      `).run({
        user_id: userId,
        email: email !== undefined ? email : null,
        whatsapp_number: whatsapp_number !== undefined ? whatsapp_number : null,
        enable_price_hike:
          enable_price_hike !== undefined ? (enable_price_hike ? 1 : 0) : null,
        enable_7day: enable7Day !== undefined ? (enable_7day ? 1 : 0) : null,
      });
    } else {
      db.prepare(`
        INSERT INTO notification_settings (user_id, email, whatsapp_number, enable_price_hike, enable_7day)
        VALUES (@user_id, @email, @whatsapp_number, @enable_price_hike, @enable_7day)
      `).run({
        user_id: userId,
        email: email || req.user.email || '',
        whatsapp_number: whatsapp_number || '',
        enable_price_hike: enable_price_hike !== undefined ? (enable_price_hike ? 1 : 0) : 1,
        enable_7day: enable_7day !== undefined ? (enable_7day ? 1 : 0) : 1,
      });
    }

    const updated = db
      .prepare('SELECT email, whatsapp_number, enable_price_hike, enable_7day FROM notification_settings WHERE user_id = ?')
      .get(userId);

    res.json({
      email: updated.email || '',
      whatsapp_number: updated.whatsapp_number || '',
      enable_price_hike: Boolean(updated.enable_price_hike),
      enable_7day: Boolean(updated.enable_7day),
      message: 'Notification settings updated',
    });
  } catch (err) {
    console.error('Error updating notification settings:', err);
    res.status(500).json({ error: err.message });
  }
});

router.post('/notification-settings', (req, res) => {
  return router.handle({ ...req, method: 'PUT' }, res);
});

// -------------------------------------------------------------
// Direct Alert Dispatch (Scoped by user_id)
// -------------------------------------------------------------
router.post('/send-alert', async (req, res) => {
  try {
    const userId = req.user.id;
    const { subscriptionId, type = 'PRICE_HIKE', channel = 'email' } = req.body;

    let sub = null;
    if (subscriptionId) {
      sub = db.prepare('SELECT * FROM subscriptions WHERE id = ? AND user_id = ?').get(subscriptionId, userId);
    }

    if (!sub) {
      // Find subscription of this user
      sub =
        db
          .prepare('SELECT * FROM subscriptions WHERE user_id = ? AND previous_cost IS NOT NULL AND cost > previous_cost LIMIT 1')
          .get(userId) ||
        db.prepare('SELECT * FROM subscriptions WHERE user_id = ? ORDER BY next_renewal_date ASC LIMIT 1').get(userId);
    }

    if (!sub) {
      return res.status(404).json({ error: 'No subscription found to send alert for.' });
    }

    const result = await sendDirectAlert({
      subscription: { ...sub, user_id: userId },
      type,
      channel,
    });

    res.json(result);
  } catch (err) {
    console.error('Error in /send-alert:', err);
    res.status(500).json({ error: err.message });
  }
});

// -------------------------------------------------------------
// Alert Logs (Scoped by user_id)
// -------------------------------------------------------------
router.get('/alert-logs', (req, res) => {
  try {
    const userId = req.user.id;
    const logs = db.prepare('SELECT * FROM alert_logs WHERE user_id = ? ORDER BY id DESC LIMIT 50').all(userId);
    res.json(logs);
  } catch (err) {
    console.error('Error fetching alert logs:', err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/alerts', (req, res) => {
  try {
    const userId = req.user.id;
    const logs = db.prepare('SELECT * FROM alert_logs WHERE user_id = ? ORDER BY id DESC LIMIT 50').all(userId);
    res.json(logs);
  } catch (err) {
    console.error('Error fetching alerts:', err);
    res.status(500).json({ error: err.message });
  }
});

// Trigger a test alert for user
router.post('/test-alert', async (req, res) => {
  try {
    const userId = req.user.id;
    const { subscriptionId, type = 'PRICE_HIKE' } = req.body;

    let sub = null;
    if (subscriptionId) {
      sub = db.prepare('SELECT * FROM subscriptions WHERE id = ? AND user_id = ?').get(subscriptionId, userId);
    }
    if (!sub) {
      sub =
        db
          .prepare('SELECT * FROM subscriptions WHERE user_id = ? AND previous_cost IS NOT NULL AND cost > previous_cost LIMIT 1')
          .get(userId) ||
        db.prepare('SELECT * FROM subscriptions WHERE user_id = ? ORDER BY next_renewal_date ASC LIMIT 1').get(userId) || {
          id: `test-${userId}`,
          name: 'Demo Streaming',
          cost: 17.99,
          previous_cost: 14.99,
          billing_cycle: 'monthly',
          next_renewal_date: new Date().toISOString().split('T')[0],
          payment_method: 'Visa ••4242',
          user_id: userId,
        };
    }

    const alertResult = await triggerAlert({ ...sub, user_id: userId }, type);
    res.json({ success: true, alert: alertResult });
  } catch (err) {
    console.error('Error triggering test alert:', err);
    res.status(500).json({ error: err.message });
  }
});

// Run renewal & price hike check on demand
router.post('/check-renewals', async (req, res) => {
  try {
    await checkRenewalsAndAlerts();
    res.json({ success: true, message: 'Renewal & price hike checks completed.' });
  } catch (err) {
    console.error('Error checking renewals:', err);
    res.status(500).json({ error: err.message });
  }
});

// -------------------------------------------------------------
// Single Subscription Details (Scoped by user_id)
// -------------------------------------------------------------
router.get('/:id', (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    const sub = db.prepare('SELECT * FROM subscriptions WHERE id = ? AND user_id = ?').get(id, userId);
    if (!sub) {
      return res.status(404).json({ error: 'Subscription not found' });
    }
    res.json(formatSubscription(sub));
  } catch (err) {
    console.error('Error fetching subscription by id:', err);
    res.status(500).json({ error: err.message });
  }
});

// -------------------------------------------------------------
// Create Subscription (Scoped by user_id)
// -------------------------------------------------------------
router.post('/', async (req, res) => {
  try {
    const userId = req.user.id;
    const {
      name,
      category = 'Other',
      cost,
      currency = 'USD',
      billing_cycle = 'monthly',
      next_renewal_date,
      auto_renew = true,
      website_url = null,
      notes = null,
      payment_method = null,
      cancel_url = null,
      cancel_steps = null,
      usage_level = 'Medium',
      is_trial = false,
      previous_cost = null,
      price_history = null,
      reviewed_cycle = false,
      item_type = 'subscription',
    } = req.body;

    if (!name || cost === undefined || !next_renewal_date) {
      return res.status(400).json({ error: 'name, cost, and next_renewal_date are required.' });
    }

    const id = uuidv4();
    const today = new Date().toISOString().split('T')[0];

    const numericCost = Number(cost);
    const numericPrevCost =
      previous_cost !== null && previous_cost !== undefined
        ? Number(previous_cost)
        : numericCost;

    let historyJson = price_history;
    if (!historyJson) {
      historyJson = JSON.stringify([{ date: today, cost: numericCost }]);
    } else if (typeof historyJson !== 'string') {
      historyJson = JSON.stringify(historyJson);
    }

    const stmt = db.prepare(`
      INSERT INTO subscriptions (
        id, name, category, cost, currency, billing_cycle, next_renewal_date,
        auto_renew, website_url, notes, payment_method, cancel_url, cancel_steps,
        usage_level, is_trial, previous_cost, price_history, reviewed_cycle, item_type, user_id
      ) VALUES (
        @id, @name, @category, @cost, @currency, @billing_cycle, @next_renewal_date,
        @auto_renew, @website_url, @notes, @payment_method, @cancel_url, @cancel_steps,
        @usage_level, @is_trial, @previous_cost, @price_history, @reviewed_cycle, @item_type, @user_id
      )
    `);

    stmt.run({
      id,
      name,
      category,
      cost: numericCost,
      currency,
      billing_cycle,
      next_renewal_date,
      auto_renew: auto_renew ? 1 : 0,
      website_url,
      notes,
      payment_method,
      cancel_url,
      cancel_steps,
      usage_level: usage_level || 'Medium',
      is_trial: is_trial ? 1 : 0,
      previous_cost: numericPrevCost,
      price_history: historyJson,
      reviewed_cycle: reviewed_cycle ? 1 : 0,
      item_type: item_type === 'bill' ? 'bill' : 'subscription',
      user_id: userId,
    });

    const created = db.prepare('SELECT * FROM subscriptions WHERE id = ? AND user_id = ?').get(id, userId);

    // If new subscription was entered with a price increase, trigger alert
    if (numericCost > numericPrevCost) {
      triggerAlert({ ...created, user_id: userId }, 'PRICE_HIKE').catch((e) =>
        console.error('Auto price-hike alert error:', e)
      );
    }

    res.status(201).json(formatSubscription(created));
  } catch (err) {
    console.error('Error creating subscription:', err);
    res.status(500).json({ error: err.message });
  }
});

// -------------------------------------------------------------
// Update Subscription (Scoped by user_id)
// -------------------------------------------------------------
router.put('/:id', async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    const existing = db.prepare('SELECT * FROM subscriptions WHERE id = ? AND user_id = ?').get(id, userId);
    if (!existing) {
      return res.status(404).json({ error: 'Subscription not found' });
    }

    const updates = { ...req.body };
    let priceHiked = false;

    // Detect price hike when updating cost
    if (updates.cost !== undefined) {
      const newCost = Number(updates.cost);
      const oldCost = Number(existing.cost);

      if (newCost > oldCost) {
        priceHiked = true;
        updates.previous_cost = oldCost;

        // Append to price history
        let history = [];
        if (existing.price_history) {
          try {
            history = JSON.parse(existing.price_history);
          } catch (e) {
            history = [];
          }
        }
        history.push({
          date: new Date().toISOString().split('T')[0],
          cost: newCost,
        });
        updates.price_history = JSON.stringify(history);
      }
    }

    // Convert booleans and integers safely for SQLite
    if (updates.auto_renew !== undefined) {
      updates.auto_renew = updates.auto_renew ? 1 : 0;
    }
    if (updates.is_trial !== undefined) {
      updates.is_trial = updates.is_trial ? 1 : 0;
    }
    if (updates.reviewed_cycle !== undefined) {
      updates.reviewed_cycle =
        updates.reviewed_cycle === 1 ||
        updates.reviewed_cycle === true ||
        updates.reviewed_cycle === '1' ||
        updates.reviewed_cycle === 'true'
          ? 1
          : 0;
    }
    if (updates.price_history && typeof updates.price_history !== 'string') {
      updates.price_history = JSON.stringify(updates.price_history);
    }
    if (updates.cost !== undefined) {
      updates.cost = Number(updates.cost);
    }
    if (updates.previous_cost !== undefined && updates.previous_cost !== null) {
      updates.previous_cost = Number(updates.previous_cost);
    }

    if (updates.item_type !== undefined) {
      updates.item_type = updates.item_type === 'bill' ? 'bill' : 'subscription';
    }

    const allowedColumns = [
      'name',
      'category',
      'cost',
      'currency',
      'billing_cycle',
      'next_renewal_date',
      'auto_renew',
      'website_url',
      'notes',
      'payment_method',
      'cancel_url',
      'cancel_steps',
      'usage_level',
      'is_trial',
      'previous_cost',
      'price_history',
      'reviewed_cycle',
      'item_type',
    ];

    const keysToUpdate = Object.keys(updates).filter((k) =>
      allowedColumns.includes(k)
    );

    if (keysToUpdate.length > 0) {
      const setClauses = keysToUpdate.map((k) => `${k} = @${k}`).join(', ');
      const stmt = db.prepare(
        `UPDATE subscriptions SET ${setClauses}, updated_at = datetime('now') WHERE id = @id AND user_id = @user_id`
      );
      stmt.run({ ...updates, id, user_id: userId });
    }

    const updated = db.prepare('SELECT * FROM subscriptions WHERE id = ? AND user_id = ?').get(id, userId);

    // If price increased, trigger instant alert
    if (priceHiked) {
      console.log(`[PriceHike] Subscription "${updated.name}" updated with price increase.`);
      triggerAlert({ ...updated, user_id: userId }, 'PRICE_HIKE').catch((e) =>
        console.error('Alert trigger on update error:', e)
      );
    }

    res.json(formatSubscription(updated));
  } catch (err) {
    console.error('Error updating subscription:', err);
    res.status(500).json({ error: err.message });
  }
});

// -------------------------------------------------------------
// Mark Subscription / Bill as Paid (Scoped by user_id)
// Advances next_renewal_date by billing cycle and resets reviewed_cycle = 0
// -------------------------------------------------------------
router.post('/:id/mark-paid', (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    const existing = db.prepare('SELECT * FROM subscriptions WHERE id = ? AND user_id = ?').get(id, userId);
    if (!existing) {
      return res.status(404).json({ error: 'Subscription or bill not found' });
    }

    let baseDate = new Date();
    if (existing.next_renewal_date && typeof existing.next_renewal_date === 'string') {
      const parts = existing.next_renewal_date.split('-').map(Number);
      if (parts.length === 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2])) {
        baseDate = new Date(parts[0], parts[1] - 1, parts[2]);
      }
    }

    const cycle = (existing.billing_cycle || 'monthly').toLowerCase();
    const nextDate = new Date(baseDate);

    if (cycle === 'weekly') {
      nextDate.setDate(nextDate.getDate() + 7);
    } else if (cycle === 'quarterly') {
      nextDate.setMonth(nextDate.getMonth() + 3);
    } else if (cycle === 'yearly' || cycle === 'annual') {
      nextDate.setFullYear(nextDate.getFullYear() + 1);
    } else {
      // Default monthly
      nextDate.setMonth(nextDate.getMonth() + 1);
    }

    const yyyy = nextDate.getFullYear();
    const mm = String(nextDate.getMonth() + 1).padStart(2, '0');
    const dd = String(nextDate.getDate()).padStart(2, '0');
    const updatedDate = `${yyyy}-${mm}-${dd}`;

    db.prepare(`
      UPDATE subscriptions
      SET next_renewal_date = ?, reviewed_cycle = 0, updated_at = datetime('now')
      WHERE id = ? AND user_id = ?
    `).run(updatedDate, id, userId);

    const updated = db.prepare('SELECT * FROM subscriptions WHERE id = ? AND user_id = ?').get(id, userId);

    const formatted = formatSubscription(updated);
    res.json({
      success: true,
      message: 'Marked as paid! Next due date updated.',
      subscription: formatted,
      ...formatted,
    });
  } catch (err) {
    console.error('Error marking as paid:', err);
    res.status(500).json({ error: err.message });
  }
});

// -------------------------------------------------------------
// Delete Subscription (Scoped by user_id)
// -------------------------------------------------------------
router.delete('/:id', (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    const stmt = db.prepare('DELETE FROM subscriptions WHERE id = ? AND user_id = ?');
    const result = stmt.run(id, userId);
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Subscription not found' });
    }
    res.json({ id, success: true, message: 'Deleted' });
  } catch (err) {
    console.error('Error deleting subscription:', err);
    res.status(500).json({ error: err.message });
  }
});

// -------------------------------------------------------------
// Receipt Parsing Endpoint
// -------------------------------------------------------------
router.post('/parse-receipt', async (req, res) => {
  const { rawText } = req.body;
  if (!rawText) return res.status(400).json({ error: 'rawText required' });
  try {
    const parsed = await parseReceipt(rawText);
    res.json({ parsed });
  } catch (e) {
    console.error('Receipt parse error', e);
    res.status(500).json({ error: e.message });
  }
});

export default router;
