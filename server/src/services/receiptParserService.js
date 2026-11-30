import db from '../config/db.js';
import fetch from 'node-fetch';

// Simple rule‑based parser
function ruleBasedParse(rawText) {
  const result = {};
  // Merchant name – look for known keywords or first line
  const lines = rawText.split(/\r?\n/).map(l => l.trim()).filter(l => l);
  const knownVendors = ['Netflix', 'Spotify', 'Apple', 'Amazon', 'Google', 'Microsoft', 'Adobe', 'GitHub', 'Stripe', 'PayPal', 'AWS', 'Azure', 'Dropbox'];
  const firstLine = lines[0];
  const vendor = knownVendors.find(v => new RegExp(v, 'i').test(rawText));
  result.name = vendor || firstLine.split(' ')[0];

  // Cost – find the line with Total or Amount Charged
  const moneyRegex = /(?:\$|USD|EUR|GBP)\s*([0-9]+(?:\.[0-9]{2})?)/i;
  const amountLine = lines.find(l => /total|amount charged|billed|charge/i.test(l)) || lines.find(l => moneyRegex.test(l));
  const moneyMatch = amountLine && amountLine.match(moneyRegex);
  if (moneyMatch) {
    result.cost = parseFloat(moneyMatch[1]);
    result.currency = moneyMatch[0].includes('$') ? 'USD' : (moneyMatch[0].match(/[A-Z]{3}/) || ['USD'])[0];
  }

  // Billing cycle – keywords
  const cycleMap = {
    weekly: /week/i,
    monthly: /month/i,
    quarterly: /quarter/i,
    yearly: /year|annual/i,
  };
  for (const [cycle, regex] of Object.entries(cycleMap)) {
    if (regex.test(rawText)) { result.billing_cycle = cycle; break; }
  }
  if (!result.billing_cycle) result.billing_cycle = 'monthly';

  // Next renewal date – look for date patterns after keywords
  const dateRegex = /(?:\b(?:on|by|until|to|date)\s*)?(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/i;
  const dateMatch = rawText.match(dateRegex);
  if (dateMatch) {
    const parsed = new Date(dateMatch[1]);
    if (!isNaN(parsed)) result.next_renewal_date = parsed.toISOString().split('T')[0];
  }
  // Fallback: set to today + 1 month of the billing cycle
  if (!result.next_renewal_date) {
    const now = new Date();
    const add = {
      weekly: 7,
      monthly: 30,
      quarterly: 90,
      yearly: 365,
    }[result.billing_cycle] || 30;
    const future = new Date(now.getTime() + add * 24 * 60 * 60 * 1000);
    result.next_renewal_date = future.toISOString().split('T')[0];
  }

  // Category – simple heuristic based on vendor
  const categoryMap = {
    Netflix: 'Entertainment',
    Spotify: 'Entertainment',
    Apple: 'Tech',
    Amazon: 'Retail',
    Google: 'Tech',
    Microsoft: 'Tech',
    Adobe: 'Productivity',
    GitHub: 'Developer',
    Stripe: 'Finance',
    PayPal: 'Finance',
    AWS: 'Cloud',
    Azure: 'Cloud',
    Dropbox: 'Storage',
  };
  result.category = categoryMap[result.name] || 'Other';

  return result;
}

export async function parseReceipt(rawText) {
  // Try rule‑based first
  const parsed = ruleBasedParse(rawText);
  // If we have a GEMINI_API_KEY, attempt a smarter fallback
  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey) {
    try {
      const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=' + apiKey, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: `Parse the following receipt text and return a JSON object with fields: name, category, cost, currency, billing_cycle, next_renewal_date.\n\n${rawText}` }] }],
          generationConfig: { responseMimeType: 'application/json' }
        })
      });
      const data = await response.json();
      if (data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts[0].text) {
        const geminiJson = JSON.parse(data.candidates[0].content.parts[0].text);
        // Merge: prefer Gemini values when they exist, otherwise keep rule‑based.
        return { ...parsed, ...geminiJson };
      }
    } catch (e) {
      console.warn('Gemini fallback failed, using rule‑based result', e);
    }
  }
  return parsed;
}
