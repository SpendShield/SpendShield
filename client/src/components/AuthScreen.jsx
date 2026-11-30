import React, { useState } from 'react';
import axios from 'axios';
import { ShieldCheck, Mail, Lock, User, ArrowRight, Sparkles, AlertCircle } from 'lucide-react';
import { playPop, playSuccess } from '../utils/soundEffects.js';
import { setToken, setUser } from '../utils/api.js';

export default function AuthScreen({ onAuthSuccess }) {
  const [isRegister, setIsRegister] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const toggleMode = (registerMode) => {
    playPop();
    setIsRegister(registerMode);
    setError(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    playPop();
    setLoading(true);
    setError(null);

    try {
      const endpoint = isRegister ? '/api/auth/register' : '/api/auth/login';
      const payload = isRegister ? { name, email, password } : { email, password };

      const res = await axios.post(endpoint, payload);
      const { token, user } = res.data;

      setToken(token);
      setUser(user);
      playSuccess();

      if (onAuthSuccess) {
        onAuthSuccess({ token, user });
      }
    } catch (err) {
      console.error('Auth error:', err);
      const msg =
        err.response?.data?.error ||
        (isRegister
          ? 'Registration failed. Please check your details.'
          : 'Invalid email or password.');
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden bg-slate-50">
      {/* Background Animated Gradient Orbs */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-24 -left-20 w-96 h-96 rounded-full bg-gradient-to-tr from-indigo-300/40 via-blue-300/35 to-purple-300/30 blur-3xl animate-blob-1" />
        <div className="absolute top-1/4 -right-24 w-[28rem] h-[28rem] rounded-full bg-gradient-to-bl from-cyan-300/35 via-sky-300/30 to-teal-200/25 blur-3xl animate-blob-2" />
        <div className="absolute -bottom-24 left-1/4 w-[30rem] h-[30rem] rounded-full bg-gradient-to-tr from-emerald-300/30 via-teal-300/25 to-sky-200/25 blur-3xl animate-blob-3" />
        <div className="absolute top-1/2 left-1/3 w-80 h-80 rounded-full bg-gradient-to-br from-rose-300/20 via-pink-200/20 to-amber-200/25 blur-3xl animate-blob-1" />
      </div>

      {/* Main Frosted-Glass Card */}
      <div className="w-full max-w-md bg-white/85 backdrop-blur-md rounded-2xl shadow-xl border border-white/70 p-6 sm:p-8 z-10 transition-all">
        {/* Logo and Brand Header */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-gradient-to-tr from-indigo-600 to-violet-600 text-white shadow-md mb-3">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">
            Sub<span className="text-indigo-600">Guard</span>
          </h1>
          <p className="text-xs font-semibold text-slate-500 mt-1 flex items-center justify-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
            AI Subscription & Expense Sentinel
          </p>
        </div>

        {/* 2-Tab Switcher: Sign In vs Create Account */}
        <div className="flex bg-slate-100/90 p-1 rounded-xl gap-1 mb-5 border border-slate-200/60">
          <button
            type="button"
            onClick={() => toggleMode(false)}
            className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition-all ${
              !isRegister
                ? 'bg-white text-indigo-600 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => toggleMode(true)}
            className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition-all ${
              isRegister
                ? 'bg-white text-indigo-600 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Create Account
          </button>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mb-4 bg-red-50 border border-red-200 text-red-700 text-xs font-semibold p-2.5 rounded-xl flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-3.5">
          {isRegister && (
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                Your Full Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  placeholder="Alex Morgan"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full text-xs pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white/90 text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
            </div>
          )}

          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                placeholder="alex@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full text-xs pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white/90 text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                minLength={6}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full text-xs pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white/90 text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              />
            </div>
            {isRegister && (
              <span className="text-[10px] text-slate-400 block mt-1">
                Must be at least 6 characters.
              </span>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-xs py-2.5 px-4 rounded-xl shadow-xs flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
          >
            {loading ? (
              <span>{isRegister ? 'Creating Account...' : 'Signing In...'}</span>
            ) : (
              <>
                <span>{isRegister ? 'Get Started Free' : 'Sign In to Dashboard'}</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        {/* Footer info */}
        <div className="mt-5 text-center text-[11px] text-slate-500">
          Protected by SubGuard 256-bit isolation & real-time Sentinel.
        </div>
      </div>
    </div>
  );
}
