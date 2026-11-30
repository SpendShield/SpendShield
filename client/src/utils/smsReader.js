import { parseSMSBatch } from './smsParser.js';

/**
 * Android SMS Native Bridge & Mock Test Feed
 *
 * Interacts with:
 * 1. Capacitor / Cordova SMS plugins or native Android bridge (window.SMS, window.AndroidSmsBridge)
 * 2. Fallback realistic bank transaction SMS simulation for desktop/browser preview & testing
 */

export const SAMPLE_BANK_SMS = [
  {
    id: 101,
    address: 'HDFCBK',
    date: Date.now() - 1000 * 60 * 35, // 35 mins ago
    body: 'Dear Customer, your Acct ending in 4102 has been debited for Rs. 480.00 at SWIGGY BANGALORE on 30-Nov-26 via UPI. Ref 43312948291. Avl Bal: Rs 14,230.50.',
  },
  {
    id: 102,
    address: 'SBINB',
    date: Date.now() - 1000 * 60 * 60 * 3, // 3 hours ago
    body: 'Rs 180.00 debited from A/C ...8821 on 30-Nov-26 sent to UBER INDIA SYSTEMS via UPI. Avl Bal Rs: 8,420.00.',
  },
  {
    id: 103,
    address: 'ICICIB',
    date: Date.now() - 1000 * 60 * 60 * 7, // 7 hours ago
    body: 'Alert! Your ICICI Bank Credit Card ending 9014 was used for INR 899.00 at BOOKMYSHOW on 30-Nov-26. Call 18001080 if not done by you.',
  },
  {
    id: 104,
    address: 'AXISBK',
    date: Date.now() - 1000 * 60 * 60 * 24, // Yesterday
    body: 'Transaction of INR 1,450.00 debited on card ending 3091 at APOLLO PHARMACY BANGALORE. Avl Lmt: INR 65,000.00.',
  },
  {
    id: 105,
    address: 'KOTAKB',
    date: Date.now() - 1000 * 60 * 60 * 30, // 30 hours ago
    body: 'Paid Rs. 1,299.00 to BESCOM ELECTRICITY BILL from Kotak Bank A/C 9912 via GPay. Ref: 9812401824.',
  },
  {
    id: 106,
    address: 'CHASE',
    date: Date.now() - 1000 * 60 * 60 * 48,
    body: 'Chase debit card alert: You spent $24.50 at STARBUCKS STORE 1402 on 28-Nov-26.',
  },
  {
    id: 107,
    address: 'HDFCBK',
    date: Date.now() - 1000 * 60 * 60 * 55,
    body: 'Your A/C 4102 has been debited by Rs. 2,199.00 for purchase at AMAZON RETAIL INDIA on 28-Nov-26.',
  },
  {
    id: 108,
    address: 'VERIFY',
    date: Date.now() - 1000 * 60 * 60 * 60,
    body: 'Your OTP for transaction at Flipkart is 492019. Do not share with anyone.', // OTP - Should be ignored by parser!
  }
];

export const SMS_PERMISSION_KEY = 'subguard_sms_permission_granted';
export const SMS_LAST_SYNC_KEY = 'subguard_sms_last_sync_time';

/**
 * Checks if running inside an Android WebView container or Capacitor
 */
export function isAndroidNative() {
  return (
    typeof window !== 'undefined' &&
    (Boolean(window.Capacitor?.isNativePlatform()) ||
      Boolean(window.AndroidSmsBridge) ||
      Boolean(window.SMS) ||
      /android/i.test(navigator.userAgent || ''))
  );
}

export const isNativeAndroid = isAndroidNative;

/**
 * Reads and parses device SMS debit expenses
 */
export async function readDeviceSMSExpenses(options = {}) {
  const limit = options.maxCount || 50;
  const rawMessages = await fetchInboxSMS(limit);
  return parseSMSBatch(rawMessages);
}

/**
 * Requests SMS read permission from user
 */
export async function requestSMSPermission() {
  if (typeof window === 'undefined') return false;

  // 1. If native Android bridge exists:
  if (window.AndroidSmsBridge?.requestPermission) {
    try {
      window.AndroidSmsBridge.requestPermission();
      const granted = window.AndroidSmsBridge.hasPermission
        ? Boolean(window.AndroidSmsBridge.hasPermission())
        : true;
      localStorage.setItem(SMS_PERMISSION_KEY, granted ? 'true' : 'false');
      return granted;
    } catch (e) {
      console.warn('Native SMS permission request failed:', e);
    }
  }

  // 2. Standard browser / simulator permission grant:
  localStorage.setItem(SMS_PERMISSION_KEY, 'true');
  return true;
}

export async function hasSMSPermission() {
  if (typeof window === 'undefined') return false;
  if (window.AndroidSmsBridge?.hasPermission) {
    try {
      return Boolean(window.AndroidSmsBridge.hasPermission());
    } catch (e) {
      return false;
    }
  }
  return localStorage.getItem(SMS_PERMISSION_KEY) === 'true';
}

/**
 * Reads SMS messages from device inbox (or fallback simulated feed)
 */
export async function fetchInboxSMS(limit = 50) {
  // 1. Check native Android bridge (AndroidSmsBridge.getRecentSMS returns a JSON string)
  if (window.AndroidSmsBridge?.getRecentSMS) {
    try {
      const raw = window.AndroidSmsBridge.getRecentSMS(limit);
      const nativeMessages = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (Array.isArray(nativeMessages) && nativeMessages.length > 0) {
        return nativeMessages;
      }
    } catch (e) {
      console.warn('AndroidSmsBridge failed, trying fallback:', e);
    }
  }

  // 2. Cordova / Capacitor SMS plugin check
  if (window.SMS?.listSMS) {
    return new Promise((resolve) => {
      window.SMS.listSMS(
        { box: 'inbox', maxCount: limit },
        (messages) => resolve(messages || []),
        (err) => {
          console.warn('Cordova listSMS error:', err);
          resolve(SAMPLE_BANK_SMS);
        }
      );
    });
  }

  // 3. Fallback: return sample bank SMS transactions
  return SAMPLE_BANK_SMS;
}

/**
 * Full sync cycle: reads SMS, parses financial debits, and syncs with backend
 */
export async function syncSMSExpenses() {
  const messages = await fetchInboxSMS(100);
  const parsedExpenses = parseSMSBatch(messages);

  let syncedCount = 0;
  const syncResults = [];

  // Post parsed transactions to SubGuard /api/expenses
  for (const exp of parsedExpenses) {
    try {
      const res = await fetch('/api/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: exp.title,
          amount: exp.amount,
          category: exp.category,
          expense_date: exp.expense_date,
          notes: exp.notes,
        }),
      });

      if (res.ok) {
        syncedCount++;
        syncResults.push(exp);
      }
    } catch (e) {
      console.error('Failed to sync SMS expense:', exp.title, e);
    }
  }

  localStorage.setItem(SMS_LAST_SYNC_KEY, new Date().toISOString());

  return {
    rawCount: messages.length,
    detectedCount: parsedExpenses.length,
    syncedCount,
    transactions: parsedExpenses,
  };
}
