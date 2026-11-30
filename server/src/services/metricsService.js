export function getDashboardMetrics(db, userId = 1) {
  // Fetch all subscriptions for the specific authenticated user
  const rows = db.prepare('SELECT * FROM subscriptions WHERE user_id = ?').all(userId);

  let totalMonthly = 0;
  let totalAnnual = 0;

  rows.forEach(r => {
    const cost = Number(r.cost) || 0;
    switch (r.billing_cycle) {
      case 'weekly':
        totalMonthly += cost * 4.3333;
        totalAnnual += cost * 52;
        break;
      case 'monthly':
        totalMonthly += cost;
        totalAnnual += cost * 12;
        break;
      case 'quarterly':
        totalMonthly += cost / 3;
        totalAnnual += cost * 4;
        break;
      case 'yearly':
        totalMonthly += cost / 12;
        totalAnnual += cost;
        break;
      default:
        totalMonthly += cost;
        totalAnnual += cost * 12;
    }
  });

  // 7-day outflow: sum of charges renewing within the next 7 days for this user
  const sevenDayRows = db.prepare(`
    SELECT cost, billing_cycle FROM subscriptions
    WHERE user_id = ? AND date(next_renewal_date) BETWEEN date('now') AND date('now', '+7 days')
  `).all(userId);
  const sevenDayOutflow = sevenDayRows.reduce((sum, r) => sum + (Number(r.cost) || 0), 0);

  // Next charge (the earliest upcoming renewal date >= today) for this user
  const nextChargeRow = db.prepare(`
    SELECT id, name, category, cost, currency, billing_cycle, next_renewal_date, payment_method, item_type,
      CAST(round(julianday(date(next_renewal_date)) - julianday(date('now'))) AS INTEGER) AS days_until
    FROM subscriptions
    WHERE user_id = ? AND date(next_renewal_date) >= date('now')
    ORDER BY next_renewal_date ASC
    LIMIT 1
  `).get(userId);

  const nextCharge = nextChargeRow ? {
    id: nextChargeRow.id,
    name: nextChargeRow.name,
    service_name: nextChargeRow.name,
    category: nextChargeRow.category,
    cost: Number(nextChargeRow.cost),
    amount: Number(nextChargeRow.cost),
    currency: nextChargeRow.currency,
    billing_cycle: nextChargeRow.billing_cycle,
    next_renewal_date: nextChargeRow.next_renewal_date,
    payment_method: nextChargeRow.payment_method,
    item_type: nextChargeRow.item_type || 'subscription',
    days_until: Math.max(0, nextChargeRow.days_until)
  } : null;

  // Upcoming renewals in next 14-30 days for this user
  const upcomingRows = db.prepare(`
    SELECT id, name, category, cost, currency, billing_cycle, next_renewal_date,
      auto_renew, website_url, notes, payment_method, cancel_url, cancel_steps,
      usage_level, is_trial, previous_cost, price_history, reviewed_cycle, item_type,
      CAST(round(julianday(date(next_renewal_date)) - julianday(date('now'))) AS INTEGER) AS days_until
    FROM subscriptions
    WHERE user_id = ? AND date(next_renewal_date) BETWEEN date('now') AND date('now', '+30 days')
    ORDER BY next_renewal_date ASC
  `).all(userId);

  const upcomingRenewals = upcomingRows.map(u => {
    let parsedPriceHistory = [];
    if (u.price_history) {
      try {
        parsedPriceHistory = typeof u.price_history === 'string' ? JSON.parse(u.price_history) : u.price_history;
      } catch (e) {
        parsedPriceHistory = [];
      }
    }
    const costNum = Number(u.cost);
    return {
      id: u.id,
      name: u.name,
      category: u.category,
      cost: costNum,
      amount: costNum,
      currency: u.currency || 'USD',
      billing_cycle: u.billing_cycle,
      next_renewal_date: u.next_renewal_date,
      auto_renew: Boolean(u.auto_renew),
      website_url: u.website_url,
      notes: u.notes,
      payment_method: u.payment_method,
      cancel_url: u.cancel_url,
      cancel_steps: u.cancel_steps,
      usage_level: u.usage_level,
      is_trial: Boolean(u.is_trial),
      previous_cost: u.previous_cost != null ? Number(u.previous_cost) : null,
      price_history: parsedPriceHistory,
      reviewed_cycle: u.reviewed_cycle === 1 || u.reviewed_cycle === true || u.reviewed_cycle === '1',
      item_type: u.item_type || 'subscription',
      days_until: Math.max(0, u.days_until)
    };
  });

  // Category breakdown for insights chart (normalized to monthly spend)
  const categoryMap = {};
  rows.forEach(r => {
    const cat = r.category || 'Other';
    const cost = Number(r.cost) || 0;
    let monthlyCost = cost;
    if (r.billing_cycle === 'weekly') monthlyCost = cost * 4.3333;
    else if (r.billing_cycle === 'quarterly') monthlyCost = cost / 3;
    else if (r.billing_cycle === 'yearly') monthlyCost = cost / 12;

    if (!categoryMap[cat]) {
      categoryMap[cat] = { category: cat, totalMonthly: 0, count: 0 };
    }
    categoryMap[cat].totalMonthly += monthlyCost;
    categoryMap[cat].count += 1;
  });

  const categorySpend = Object.values(categoryMap).map(c => ({
    category: c.category,
    name: c.category,
    total: Number(c.totalMonthly.toFixed(2)),
    totalMonthly: Number(c.totalMonthly.toFixed(2)),
    amount: Number(c.totalMonthly.toFixed(2)),
    count: c.count
  })).sort((a, b) => b.totalMonthly - a.totalMonthly);

  // Price hikes: subscriptions where current cost exceeds previous_cost
  const priceHikes = rows
    .filter(r => r.previous_cost != null && Number(r.cost) > Number(r.previous_cost))
    .map(r => {
      const current = Number(r.cost);
      const prev = Number(r.previous_cost);
      const diff = current - prev;
      return {
        id: r.id,
        name: r.name,
        category: r.category,
        billing_cycle: r.billing_cycle,
        cost: current,
        previous_cost: prev,
        old: prev,
        new: current,
        currentCost: current,
        previousCost: prev,
        difference: Number(diff.toFixed(2)),
        percentage: prev > 0 ? Math.round((diff / prev) * 100) : 100,
        cancel_url: r.cancel_url,
        cancel_steps: r.cancel_steps,
        next_renewal_date: r.next_renewal_date,
        payment_method: r.payment_method
      };
    });

  return {
    totalMonthly: Number(totalMonthly.toFixed(2)),
    totalAnnual: Number(totalAnnual.toFixed(2)),
    activeCount: rows.length,
    sevenDayOutflow: Number(sevenDayOutflow.toFixed(2)),
    nextCharge,
    upcomingRenewals,
    categorySpend,
    priceHikes
  };
}
