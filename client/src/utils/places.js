// Curated popular cities and countries with exact IANA timezone and ISO currency code
export const POPULAR_PLACES = [
  // India
  { label: 'Mumbai, India', city: 'Mumbai', country: 'India', timeZone: 'Asia/Kolkata', currency: 'INR', symbol: '₹' },
  { label: 'Bengaluru, India', city: 'Bengaluru', country: 'India', timeZone: 'Asia/Kolkata', currency: 'INR', symbol: '₹' },
  { label: 'Delhi, India', city: 'Delhi', country: 'India', timeZone: 'Asia/Kolkata', currency: 'INR', symbol: '₹' },
  { label: 'Chennai, India', city: 'Chennai', country: 'India', timeZone: 'Asia/Kolkata', currency: 'INR', symbol: '₹' },
  { label: 'Hyderabad, India', city: 'Hyderabad', country: 'India', timeZone: 'Asia/Kolkata', currency: 'INR', symbol: '₹' },
  { label: 'Kolkata, India', city: 'Kolkata', country: 'India', timeZone: 'Asia/Kolkata', currency: 'INR', symbol: '₹' },
  { label: 'Pune, India', city: 'Pune', country: 'India', timeZone: 'Asia/Kolkata', currency: 'INR', symbol: '₹' },

  // United States
  { label: 'New York, USA', city: 'New York', country: 'USA', timeZone: 'America/New_York', currency: 'USD', symbol: '$' },
  { label: 'San Francisco, USA', city: 'San Francisco', country: 'USA', timeZone: 'America/Los_Angeles', currency: 'USD', symbol: '$' },
  { label: 'Chicago, USA', city: 'Chicago', country: 'USA', timeZone: 'America/Chicago', currency: 'USD', symbol: '$' },
  { label: 'Seattle, USA', city: 'Seattle', country: 'USA', timeZone: 'America/Los_Angeles', currency: 'USD', symbol: '$' },
  { label: 'Austin, USA', city: 'Austin', country: 'USA', timeZone: 'America/Chicago', currency: 'USD', symbol: '$' },

  // United Kingdom & Europe
  { label: 'London, UK', city: 'London', country: 'UK', timeZone: 'Europe/London', currency: 'GBP', symbol: '£' },
  { label: 'Berlin, Germany', city: 'Berlin', country: 'Germany', timeZone: 'Europe/Berlin', currency: 'EUR', symbol: '€' },
  { label: 'Paris, France', city: 'Paris', country: 'France', timeZone: 'Europe/Paris', currency: 'EUR', symbol: '€' },
  { label: 'Amsterdam, Netherlands', city: 'Amsterdam', country: 'Netherlands', timeZone: 'Europe/Amsterdam', currency: 'EUR', symbol: '€' },
  { label: 'Zurich, Switzerland', city: 'Zurich', country: 'Switzerland', timeZone: 'Europe/Zurich', currency: 'CHF', symbol: 'CHF ' },

  // Middle East & Asia
  { label: 'Dubai, UAE', city: 'Dubai', country: 'UAE', timeZone: 'Asia/Dubai', currency: 'AED', symbol: 'AED ' },
  { label: 'Singapore', city: 'Singapore', country: 'Singapore', timeZone: 'Asia/Singapore', currency: 'SGD', symbol: 'S$' },
  { label: 'Tokyo, Japan', city: 'Tokyo', country: 'Japan', timeZone: 'Asia/Tokyo', currency: 'JPY', symbol: '¥' },
  { label: 'Hong Kong', city: 'Hong Kong', country: 'China', timeZone: 'Asia/Hong_Kong', currency: 'HKD', symbol: 'HK$' },
  { label: 'Seoul, South Korea', city: 'Seoul', country: 'South Korea', timeZone: 'Asia/Seoul', currency: 'KRW', symbol: '₩' },

  // Americas & Oceania
  { label: 'Toronto, Canada', city: 'Toronto', country: 'Canada', timeZone: 'America/Toronto', currency: 'CAD', symbol: 'CA$' },
  { label: 'Vancouver, Canada', city: 'Vancouver', country: 'Canada', timeZone: 'America/Vancouver', currency: 'CAD', symbol: 'CA$' },
  { label: 'Sydney, Australia', city: 'Sydney', country: 'Australia', timeZone: 'Australia/Sydney', currency: 'AUD', symbol: 'A$' },
  { label: 'Melbourne, Australia', city: 'Melbourne', country: 'Australia', timeZone: 'Australia/Melbourne', currency: 'AUD', symbol: 'A$' },
];

export const CURRENCY_SYMBOLS = {
  USD: '$',
  EUR: '€',
  GBP: '£',
  INR: '₹',
  AED: 'AED ',
  SGD: 'S$',
  CAD: 'CA$',
  AUD: 'A$',
  JPY: '¥',
  CHF: 'CHF ',
  HKD: 'HK$',
  KRW: '₩',
};

export function getCurrencySymbol(currency = 'USD') {
  if (CURRENCY_SYMBOLS[currency]) return CURRENCY_SYMBOLS[currency];
  try {
    const parts = new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
    }).formatToParts(0);
    return parts.find((p) => p.type === 'currency')?.value || (currency ? currency + ' ' : '$');
  } catch (e) {
    return currency ? currency + ' ' : '$';
  }
}

export function formatCurrency(amount, currency = 'USD') {
  const num = Number(amount || 0);
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: currency || 'USD',
      maximumFractionDigits: 2,
    }).format(num);
  } catch (e) {
    const sym = getCurrencySymbol(currency);
    return `${sym}${num.toFixed(2)}`;
  }
}

export const STORAGE_KEY = 'subguard_selected_place';
export const AUTO_CACHE_KEY = 'subguard_user_place_auto';

export function getSelectedPlace() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error('Failed to parse selected place from localStorage', e);
  }
  return null;
}

export function setSelectedPlace(place) {
  try {
    if (place) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(place));
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch (e) {
    console.error('Failed to save selected place to localStorage', e);
  }
}

export function clearSelectedPlace() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (e) {
    // ignore
  }
}

// Fallback place resolution from browser environment (zero network required)
export function getFallbackBrowserPlace() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    const matched = POPULAR_PLACES.find((p) => p.timeZone === tz);
    if (matched) {
      return { ...matched, isAuto: true };
    }

    const tzAbbr =
      new Intl.DateTimeFormat(undefined, { timeZoneName: 'short' })
        .formatToParts(new Date())
        .find((p) => p.type === 'timeZoneName')?.value || 'Local';

    let currency = 'USD';
    let symbol = '$';
    if (tz.includes('Kolkata') || tz.includes('Calcutta') || tzAbbr === 'IST') {
      currency = 'INR';
      symbol = '₹';
    } else if (tz.includes('London') || tzAbbr === 'GMT' || tzAbbr === 'BST') {
      currency = 'GBP';
      symbol = '£';
    } else if (
      tz.includes('Berlin') ||
      tz.includes('Paris') ||
      tz.includes('Rome') ||
      tz.includes('Madrid') ||
      tzAbbr === 'CET' ||
      tzAbbr === 'CEST'
    ) {
      currency = 'EUR';
      symbol = '€';
    } else if (tz.includes('Tokyo')) {
      currency = 'JPY';
      symbol = '¥';
    } else if (tz.includes('Dubai')) {
      currency = 'AED';
      symbol = 'AED ';
    } else if (tz.includes('Singapore')) {
      currency = 'SGD';
      symbol = 'S$';
    } else if (tz.includes('Sydney') || tz.includes('Melbourne')) {
      currency = 'AUD';
      symbol = 'A$';
    } else if (tz.includes('Toronto') || tz.includes('Vancouver')) {
      currency = 'CAD';
      symbol = 'CA$';
    }

    const city = tz.split('/')[1]?.replace(/_/g, ' ') || tzAbbr;
    return {
      label: `${city} (${tzAbbr})`,
      city: city || 'Local',
      country: '',
      timeZone: tz,
      currency,
      symbol,
      isAuto: true,
    };
  } catch (e) {
    return {
      label: 'Local',
      city: 'Local',
      country: '',
      timeZone: 'UTC',
      currency: 'USD',
      symbol: '$',
      isAuto: true,
    };
  }
}

// Silent automatic location & currency detector via ipwho.is with fallback
export async function detectAutoPlace() {
  try {
    const cached = sessionStorage.getItem(AUTO_CACHE_KEY);
    if (cached) {
      return JSON.parse(cached);
    }
  } catch (e) {}

  try {
    const res = await fetch('https://ipwho.is/');
    const data = await res.json();
    if (data && data.success) {
      const city = data.city || '';
      const country = data.country || '';
      const tz = data.timezone?.id || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      const currency = data.currency?.code || 'USD';
      const symbol = data.currency?.symbol || getCurrencySymbol(currency);

      const place = {
        label: city && country ? `${city}, ${country}` : city || country || 'Local',
        city: city || 'Local',
        country: country || '',
        timeZone: tz,
        currency,
        symbol,
        isAuto: true,
      };

      try {
        sessionStorage.setItem(AUTO_CACHE_KEY, JSON.stringify(place));
      } catch (e) {}

      return place;
    }
  } catch (err) {
    console.debug('ipwho.is detection failed, falling back to browser timezone:', err);
  }

  return getFallbackBrowserPlace();
}

export function createCustomPlace(name, defaultTz, defaultCurrency) {
  const cleanName = (name || '').trim();
  const tz = defaultTz || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const currency = defaultCurrency || 'USD';
  return {
    label: cleanName,
    city: cleanName.split(',')[0].trim(),
    country: cleanName.includes(',') ? cleanName.split(',')[1].trim() : '',
    timeZone: tz,
    currency,
    symbol: getCurrencySymbol(currency),
    isCustom: true,
  };
}
