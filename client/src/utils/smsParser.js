/**
 * SubGuard Android SMS Expense Parser & Reader Engine
 *
 * Automatically parses financial/banking SMS messages from banks, UPI, cards,
 * and wallets (HDFC, SBI, ICICI, Axis, Chase, Citi, Wells Fargo, Amex, Paytm, GPay, PhonePe, etc.)
 * and turns them into classified expense transactions.
 */

export const KNOWN_CATEGORIES = [
  'Food',
  'Travel',
  'Entertainment',
  'Work',
  'Shopping',
  'Health',
  'Bills',
  'Other',
];

// Heuristics for merchant / keyword categorization
const CATEGORY_RULES = [
  {
    category: 'Food',
    keywords: [
      'swiggy', 'zomato', 'mcdonald', 'starbucks', 'dominos', 'pizza', 'burger',
      'cafe', 'restaurant', 'dine', 'food', 'kfc', 'subway', 'dunkin', 'blinkit',
      'zepto', 'instamart', 'bigbasket', 'grocery', 'supermarket', 'bakery'
    ]
  },
  {
    category: 'Travel',
    keywords: [
      'uber', 'ola', 'rapido', 'irctc', 'rail', 'metro', 'flight', 'indigo',
      'air india', 'makemytrip', 'goibibo', 'fuel', 'petrol', 'diesel', 'hpcl',
      'bpcl', 'iocl', 'toll', 'fastag', 'parking', 'cab', 'airline'
    ]
  },
  {
    category: 'Entertainment',
    keywords: [
      'netflix', 'spotify', 'hotstar', 'prime video', 'youtube', 'bookmyshow',
      'cinema', 'movie', 'pvr', 'inox', 'theatre', 'apple music', 'steam',
      'playstation', 'xbox', 'disney', 'gaming'
    ]
  },
  {
    category: 'Work',
    keywords: [
      'github', 'aws', 'google cloud', 'azure', 'openai', 'chatgpt', 'slack',
      'zoom', 'adobe', 'jetbrains', 'notion', 'domain', 'godaddy', 'hostinger',
      'digitalocean', 'workspace', 'linkedin'
    ]
  },
  {
    category: 'Shopping',
    keywords: [
      'amazon', 'flipkart', 'myntra', 'ajio', 'tata cliq', 'nykaa', 'meesho',
      'zara', 'h&m', 'uniqlo', 'retail', 'mall', 'clothing', 'store', 'mart',
      'decathlon', 'ikea'
    ]
  },
  {
    category: 'Health',
    keywords: [
      'pharmacy', 'apollo', '1mg', 'pharmeasy', 'medplus', 'hospital', 'clinic',
      'doctor', 'diagnostic', 'pathology', 'cult.fit', 'gym', 'fitness',
      'medical', 'healthcare'
    ]
  },
  {
    category: 'Bills',
    keywords: [
      'electricity', 'bescom', 'tneb', 'water', 'gas', 'broadband', 'wifi',
      'airtel', 'jio', 'vi ', 'vodafone', 'bsnl', 'recharge', 'dth', 'tata play',
      'maintenance', 'rent', 'utility', 'bill'
    ]
  }
];

/**
 * Checks if an SMS is a debit/payment transaction
 */
export function isDebitTransactionSMS(body = '') {
  const text = body.toLowerCase();

  // Negative filters: OTPs, balance queries, credit/salary/refunds, promotional ads
  if (
    text.includes('otp') ||
    text.includes('verification code') ||
    text.includes('is your secret code') ||
    text.includes('credited with') ||
    text.includes('has been credited') ||
    text.includes('received rs') ||
    text.includes('salary') ||
    text.includes('refund of') ||
    text.includes('cashback')
  ) {
    return false;
  }

  // Positive markers for debits
  const debitMarkers = [
    'debited',
    'paid to',
    'sent to',
    'spent',
    'purchase of',
    'txn of',
    'transaction of',
    'deducted',
    'withdrawn',
    'charged',
    'payment of',
    'used at',
    'transfer to'
  ];

  return debitMarkers.some((marker) => text.includes(marker));
}

/**
 * Extracts transaction amount from SMS text
 */
export function extractAmount(body = '') {
  // Matches currency variations: Rs. 450, Rs 1,299.50, INR 500, USD 12.99, $25.50, etc.
  const regexes = [
    /(?:rs\.?|inr|usd|\$|aed|gbp|eur)\s*([0-9,]+(?:\.[0-9]{1,2})?)/i,
    /(?:debited(?:\s+by)?|spent|paid|payment of|vpa\s+[^\s]+\s+for)\s*(?:rs\.?|inr|\$)?\s*([0-9,]+(?:\.[0-9]{1,2})?)/i,
    /([0-9,]+(?:\.[0-9]{1,2})?)\s*(?:debited|spent|paid)/i
  ];

  for (const regex of regexes) {
    const match = body.match(regex);
    if (match && match[1]) {
      const cleanNum = match[1].replace(/,/g, '');
      const parsed = parseFloat(cleanNum);
      if (!isNaN(parsed) && parsed > 0 && parsed < 10000000) {
        return parsed;
      }
    }
  }

  return null;
}

/**
 * Extracts merchant/payee name from SMS text
 */
export function extractMerchant(body = '') {
  const text = body.trim();

  // Pattern 1: paid to / sent to / at / to <Merchant>
  const merchantPatterns = [
    /(?:paid to|sent to|transfer to|transferred to|vpa)\s+([A-Za-z0-9\s&._'-]{2,28}?)(?:\s+(?:on|ref|upi|avl|bal|using|via|at|\.|\,)|$)/i,
    /(?:at|info\/|in\*)\s+([A-Za-z0-9\s&._'-]{2,28}?)(?:\s+(?:on|ref|upi|avl|bal|using|via|\.|\,)|$)/i,
    /(?:purchase at|spent at|used at)\s+([A-Za-z0-9\s&._'-]{2,28}?)(?:\s+(?:on|ref|upi|avl|bal|\.|\,)|$)/i
  ];

  for (const pattern of merchantPatterns) {
    const match = text.match(pattern);
    if (match && match[1]) {
      let candidate = match[1].trim().replace(/[.,;:]+$/, '');
      if (candidate.length > 1 && !/^(the|a|an|your|card|bank|account|rs|inr)$/i.test(candidate)) {
        return candidate.charAt(0).toUpperCase() + candidate.slice(1);
      }
    }
  }

  // Fallback to recognized major merchants directly
  const allKeywords = CATEGORY_RULES.flatMap((r) => r.keywords);
  for (const kw of allKeywords) {
    if (new RegExp(`\\b${kw}\\b`, 'i').test(text)) {
      return kw.charAt(0).toUpperCase() + kw.slice(1);
    }
  }

  return 'Card/UPI Expense';
}

/**
 * Categorizes an expense based on merchant name and SMS body
 */
export function categorizeSMS(merchant = '', body = '') {
  const combined = `${merchant} ${body}`.toLowerCase();

  for (const rule of CATEGORY_RULES) {
    for (const kw of rule.keywords) {
      if (combined.includes(kw)) {
        return rule.category;
      }
    }
  }

  return 'Other';
}

/**
 * Parses a single SMS into a structured SubGuard expense object
 */
export function parseSMS(sms) {
  const body = sms.body || sms.message || '';
  const sender = sms.address || sms.sender || '';
  const timestamp = sms.date ? new Date(Number(sms.date) || sms.date) : new Date();

  if (!isDebitTransactionSMS(body)) {
    return null;
  }

  const amount = extractAmount(body);
  if (!amount) {
    return null;
  }

  const merchant = extractMerchant(body);
  const category = categorizeSMS(merchant, body);

  const formattedDate = !isNaN(timestamp.getTime())
    ? timestamp.toISOString().split('T')[0]
    : new Date().toISOString().split('T')[0];

  return {
    id: `sms-${sms.id || Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    title: merchant,
    amount,
    category,
    expense_date: formattedDate,
    notes: `Auto-read from SMS (${sender || 'Bank alert'}): "${body.slice(0, 100)}..."`,
    raw_sms: body,
    sender,
    source: 'sms',
    read_at: new Date().toISOString(),
  };
}

/**
 * Batch parses an array of SMS messages, filtering duplicates and non-transactions
 */
export function parseSMSBatch(smsList = []) {
  const expenses = [];
  const seenSignatures = new Set();

  for (const sms of smsList) {
    const parsed = parseSMS(sms);
    if (parsed) {
      // Signature deduplication based on amount + date + title
      const sig = `${parsed.amount}-${parsed.expense_date}-${parsed.title.toLowerCase()}`;
      if (!seenSignatures.has(sig)) {
        seenSignatures.add(sig);
        expenses.push(parsed);
      }
    }
  }

  return expenses;
}
