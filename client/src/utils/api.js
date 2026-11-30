import axios from 'axios';

export function getToken() {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('subguard_token');
}

export function setToken(token) {
  if (typeof window === 'undefined') return;
  if (token) {
    localStorage.setItem('subguard_token', token);
    axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
  } else {
    localStorage.removeItem('subguard_token');
    delete axios.defaults.headers.common['Authorization'];
  }
}

export function getUser() {
  if (typeof window === 'undefined') return null;
  try {
    const u = localStorage.getItem('subguard_user');
    return u ? JSON.parse(u) : null;
  } catch (e) {
    return null;
  }
}

export function setUser(user) {
  if (typeof window === 'undefined') return;
  if (user) {
    localStorage.setItem('subguard_user', JSON.stringify(user));
  } else {
    localStorage.removeItem('subguard_user');
  }
}

export function clearAuth() {
  setToken(null);
  setUser(null);
}

// Initialize axios headers
const initialToken = getToken();
if (initialToken) {
  axios.defaults.headers.common['Authorization'] = `Bearer ${initialToken}`;
}

// Global fetch interceptor to automatically attach Authorization header to all /api calls
if (typeof window !== 'undefined' && !window.__subguard_fetch_wrapped) {
  const originalFetch = window.fetch;
  window.fetch = async function (url, options = {}) {
    const token = getToken();
    const urlStr = typeof url === 'string' ? url : url.url || '';

    if (token && urlStr.startsWith('/api') && !urlStr.startsWith('/api/auth/login') && !urlStr.startsWith('/api/auth/register')) {
      options = options || {};
      if (!options.headers) {
        options.headers = {};
      }

      if (options.headers instanceof Headers) {
        if (!options.headers.has('Authorization')) {
          options.headers.set('Authorization', `Bearer ${token}`);
        }
      } else if (Array.isArray(options.headers)) {
        options.headers.push(['Authorization', `Bearer ${token}`]);
      } else {
        if (!options.headers['Authorization']) {
          options.headers['Authorization'] = `Bearer ${token}`;
        }
      }
    }

    const response = await originalFetch.call(this, url, options);

    if (response.status === 401 && !urlStr.startsWith('/api/auth/')) {
      window.dispatchEvent(new CustomEvent('subguard:unauthorized'));
    }

    return response;
  };

  // Also intercept axios 401s
  axios.interceptors.response.use(
    (response) => response,
    (error) => {
      if (error.response && error.response.status === 401 && !error.config.url?.startsWith('/api/auth/')) {
        window.dispatchEvent(new CustomEvent('subguard:unauthorized'));
      }
      return Promise.reject(error);
    }
  );

  window.__subguard_fetch_wrapped = true;
}
