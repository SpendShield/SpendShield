import React, { useEffect, useState, useCallback, useRef } from 'react';
import axios from 'axios';
import {
  ShieldCheck,
  Search,
  Volume2,
  VolumeX,
  Plus,
  FileText,
  Sparkles,
  X,
  LogOut,
  User,
  Layers,
  Receipt,
  MapPin,
  ChevronDown,
  LocateFixed,
  Check,
} from 'lucide-react';
import {
  POPULAR_PLACES,
  getSelectedPlace,
  setSelectedPlace,
  clearSelectedPlace,
  detectAutoPlace,
  getFallbackBrowserPlace,
  createCustomPlace,
} from './utils/places.js';
import KpiHeader from './components/KpiHeader.jsx';
import LiveAlertStrip from './components/LiveAlertStrip.jsx';
import RenewalTimeline from './components/RenewalTimeline.jsx';
import QuickAddTemplates from './components/QuickAddTemplates.jsx';
import RightPanelTabs from './components/RightPanelTabs.jsx';
import ExpensesFocusView from './components/ExpensesFocusView.jsx';
import SubscriptionDrawer from './components/SubscriptionDrawer.jsx';
import AddSubscriptionModal from './components/AddSubscriptionModal.jsx';
import ReceiptParserModal from './components/ReceiptParserModal.jsx';
import AuthScreen from './components/AuthScreen.jsx';
import {
  playPop,
  playSuccess,
  playAlert,
  isSoundEnabled,
  toggleSound,
} from './utils/soundEffects.js';
import {
  getToken,
  setToken,
  getUser,
  setUser,
  clearAuth,
} from './utils/api.js';

export default function App() {
  const [token, setTokenState] = useState(() => getToken());
  const [currentUser, setCurrentUserState] = useState(() => getUser());

  const [dashboard, setDashboard] = useState(null);
  const [subscriptions, setSubscriptions] = useState([]);
  const [priceHikes, setPriceHikes] = useState([]);
  const [notificationSettings, setNotificationSettings] = useState(null);
  const [alertLogs, setAlertLogs] = useState([]);
  const [expensesData, setExpensesData] = useState({
    expenses: [],
    summary: { monthlyExpenseTotal: 0, categoryTotals: [] },
  });

  // UI state
  const [activeView, setActiveView] = useState('subscriptions'); // 'subscriptions' | 'expenses'
  const [selectedSub, setSelectedSub] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [soundOn, setSoundOn] = useState(() => isSoundEnabled());
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [receiptModalOpen, setReceiptModalOpen] = useState(false);

  // Place and Location State
  const [selectedPlace, setSelectedPlaceState] = useState(() => {
    return getSelectedPlace() || getFallbackBrowserPlace();
  });
  const [placePickerOpen, setPlacePickerOpen] = useState(false);
  const [placeSearchQuery, setPlaceSearchQuery] = useState('');
  const [isDetectingPlace, setIsDetectingPlace] = useState(false);
  const placePickerRef = useRef(null);

  const handleViewSwitch = (view) => {
    playPop();
    setActiveView(view);
  };

  // Auto-detect silently on mount if no manual place is saved
  useEffect(() => {
    const manual = getSelectedPlace();
    if (!manual) {
      detectAutoPlace().then((detected) => {
        if (detected) {
          setSelectedPlaceState(detected);
        }
      });
    }
  }, []);

  // Close place popover on click outside
  useEffect(() => {
    if (!placePickerOpen) return;
    const handleClickOutside = (e) => {
      if (placePickerRef.current && !placePickerRef.current.contains(e.target)) {
        setPlacePickerOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [placePickerOpen]);

  const handleSelectPlace = (place) => {
    playSuccess();
    setSelectedPlace(place);
    setSelectedPlaceState(place);
    setPlacePickerOpen(false);
    setPlaceSearchQuery('');
  };

  const handleResetAutoDetect = async () => {
    playPop();
    setIsDetectingPlace(true);
    clearSelectedPlace();
    try {
      sessionStorage.removeItem('subguard_user_place_auto');
      sessionStorage.removeItem('subguard_user_place');
      const detected = await detectAutoPlace();
      setSelectedPlaceState(detected);
      playSuccess();
    } catch (e) {
      console.error('Auto-detect error:', e);
    } finally {
      setIsDetectingPlace(false);
      setPlacePickerOpen(false);
      setPlaceSearchQuery('');
    }
  };

  const handleSelectCustomPlace = (customName) => {
    if (!customName.trim()) return;
    playSuccess();
    const custom = createCustomPlace(
      customName,
      selectedPlace?.timeZone,
      selectedPlace?.currency
    );
    setSelectedPlace(custom);
    setSelectedPlaceState(custom);
    setPlacePickerOpen(false);
    setPlaceSearchQuery('');
  };

  const filteredPlaces = POPULAR_PLACES.filter((p) => {
    if (!placeSearchQuery.trim()) return true;
    const q = placeSearchQuery.toLowerCase();
    return (
      p.label.toLowerCase().includes(q) ||
      p.city.toLowerCase().includes(q) ||
      p.country.toLowerCase().includes(q) ||
      p.currency.toLowerCase().includes(q)
    );
  });

  // Listen for unauthorized 401 events to log out cleanly
  useEffect(() => {
    const handleUnauthorized = () => {
      clearAuth();
      setTokenState(null);
      setCurrentUserState(null);
    };

    window.addEventListener('subguard:unauthorized', handleUnauthorized);
    return () => {
      window.removeEventListener('subguard:unauthorized', handleUnauthorized);
    };
  }, []);

  // Fetch all live dashboard and subscription data for logged-in user
  const fetchData = useCallback(async () => {
    if (!token) return;

    try {
      const [dashRes, subsRes, notifRes, alertsRes, expRes] = await Promise.all([
        axios.get('/api/subscriptions/dashboard'),
        axios.get('/api/subscriptions'),
        axios.get('/api/subscriptions/notification-settings'),
        axios.get('/api/subscriptions/alert-logs'),
        axios.get('/api/expenses'),
      ]);

      setDashboard(dashRes.data);
      setSubscriptions(subsRes.data || []);
      setPriceHikes(dashRes.data?.priceHikes || []);
      setNotificationSettings(notifRes.data || null);
      setAlertLogs(alertsRes.data || []);
      setExpensesData(
        expRes.data || {
          expenses: [],
          summary: { monthlyExpenseTotal: 0, categoryTotals: [] },
        }
      );
    } catch (e) {
      console.error('SubGuard data fetch error:', e);
      if (e.response && e.response.status === 401) {
        clearAuth();
        setTokenState(null);
        setCurrentUserState(null);
      }
    }
  }, [token]);

  useEffect(() => {
    if (token) {
      fetchData();
      const interval = setInterval(fetchData, 30000); // Poll every 30s
      return () => clearInterval(interval);
    }
  }, [token, fetchData]);

  const handleAuthSuccess = ({ token: newToken, user: newUser }) => {
    setTokenState(newToken);
    setCurrentUserState(newUser);
  };

  const handleLogout = () => {
    playPop();
    clearAuth();
    setTokenState(null);
    setCurrentUserState(null);
    setDashboard(null);
    setSubscriptions([]);
    setPriceHikes([]);
    setExpensesData({
      expenses: [],
      summary: { monthlyExpenseTotal: 0, categoryTotals: [] },
    });
  };

  const handleSoundToggle = () => {
    const next = toggleSound();
    setSoundOn(next);
  };

  const handleOpenAdd = () => {
    playPop();
    setAddModalOpen(true);
  };

  const handleOpenReceipt = () => {
    playPop();
    setReceiptModalOpen(true);
  };

  const openDrawer = (sub) => {
    playPop();
    setSelectedSub(sub);
  };

  const closeDrawer = () => {
    setSelectedSub(null);
  };

  // If not authenticated, render the high-contrast frosted glass AuthScreen
  if (!token) {
    return <AuthScreen onAuthSuccess={handleAuthSuccess} />;
  }

  const initialLetter =
    currentUser?.name?.trim() ? currentUser.name.trim()[0].toUpperCase() : 'U';

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden flex flex-col text-slate-900 relative">
      {/* 1. Cool Animated Moving Pastel Background (Fixed behind canvas) */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-slate-50">
        <div className="absolute -top-24 -left-20 w-96 h-96 rounded-full bg-gradient-to-tr from-indigo-300/40 via-blue-300/35 to-purple-300/30 blur-3xl animate-blob-1" />
        <div className="absolute top-1/4 -right-24 w-[28rem] h-[28rem] rounded-full bg-gradient-to-bl from-cyan-300/35 via-sky-300/30 to-teal-200/25 blur-3xl animate-blob-2" />
        <div className="absolute -bottom-24 left-1/4 w-[30rem] h-[30rem] rounded-full bg-gradient-to-tr from-emerald-300/30 via-teal-300/25 to-sky-200/25 blur-3xl animate-blob-3" />
        <div className="absolute top-1/2 left-1/3 w-80 h-80 rounded-full bg-gradient-to-br from-rose-300/20 via-pink-200/20 to-amber-200/25 blur-3xl animate-blob-1" />
      </div>

      {/* 2. Compact Top Navbar (h-14 shrink-0) with User Profile & Logout */}
      <header className="h-14 shrink-0 px-4 flex items-center justify-between border-b border-white/70 bg-white/60 backdrop-blur-md z-10">
        {/* Left: Brand Shield & Name */}
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-600 text-white flex items-center justify-center shadow-xs">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="flex items-center gap-2">
            <span className="font-black text-base tracking-tight text-slate-900">
              Sub<span className="text-indigo-600">Guard</span>
            </span>
            <span className="hidden xl:inline-flex items-center gap-1 text-[10px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200/60 px-2 py-0.5 rounded-full">
              <Sparkles className="w-3 h-3 text-indigo-500" /> Sentinel Active
            </span>
          </div>
        </div>

        {/* Center-Left: Mode Toggle (Subscriptions vs Expenses) */}
        <div className="flex items-center bg-slate-100/90 p-0.5 rounded-xl border border-slate-200/60 shadow-2xs">
          <button
            type="button"
            onClick={() => handleViewSwitch('subscriptions')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all duration-150 ${
              activeView === 'subscriptions'
                ? 'bg-white text-indigo-600 shadow-2xs'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Subscriptions</span>
          </button>
          <button
            type="button"
            onClick={() => handleViewSwitch('expenses')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all duration-150 ${
              activeView === 'expenses'
                ? 'bg-white text-violet-600 shadow-2xs'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>Expenses</span>
            {expensesData?.expenses?.length > 0 && (
              <span className="text-[10px] font-extrabold px-1.5 py-0.2 rounded-full bg-violet-100 text-violet-700">
                {expensesData.expenses.length}
              </span>
            )}
          </button>
        </div>

        {/* Center: Inline Search Input */}
        <div className="relative w-36 sm:w-52 md:w-64 hidden md:block">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search subscriptions, tags..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full text-xs pl-8 pr-7 py-1.5 rounded-xl border border-slate-200/80 bg-white/90 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 placeholder-slate-400"
          />
          {searchQuery && (
            <button
              onClick={() => {
                playPop();
                setSearchQuery('');
              }}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* Right: Place & Currency Selector Pill, User Profile Pill, Sound Toggle, Paste Receipt, + Add Subscription, Logout */}
        <div className="flex items-center gap-2">
          {/* Location & Currency Selector Pill */}
          <div className="relative" ref={placePickerRef}>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  playPop();
                  setPlacePickerOpen(!placePickerOpen);
                }}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-bold transition-all shadow-2xs active:scale-95 ${
                  placePickerOpen
                    ? 'bg-indigo-50 border-indigo-300 text-indigo-700 ring-2 ring-indigo-500/20'
                    : 'bg-white/85 hover:bg-white border-slate-200/80 text-slate-800'
                }`}
                title={`Active Location: ${selectedPlace?.label || selectedPlace?.city || 'Detecting...'}. Click to change.`}
              >
                <MapPin className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                <span className="truncate max-w-[90px] sm:max-w-[120px]">
                  {selectedPlace?.city || 'Location'}
                </span>
                <ChevronDown
                  className={`w-3 h-3 text-slate-400 transition-transform duration-150 ${
                    placePickerOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <button
                type="button"
                onClick={() => {
                  playPop();
                  setPlacePickerOpen(!placePickerOpen);
                }}
                className="hidden sm:flex items-center gap-1 px-2 py-1.5 rounded-xl bg-white/85 hover:bg-white border border-slate-200/80 text-xs font-black text-slate-700 shadow-2xs active:scale-95 transition-all"
                title={`Active Currency: ${selectedPlace?.currency || 'USD'} (${selectedPlace?.symbol || '$'}). Click to change.`}
              >
                <span className="text-indigo-600 font-extrabold">
                  {selectedPlace?.symbol || '$'}
                </span>
                <span>{selectedPlace?.currency || 'USD'}</span>
              </button>
            </div>

            {/* Frosted Glass Dropdown Popover */}
            {placePickerOpen && (
              <div className="absolute right-0 mt-2 w-72 sm:w-80 bg-white/95 backdrop-blur-xl border border-slate-200/90 shadow-2xl rounded-2xl p-3 z-50 animate-in fade-in zoom-in-95 duration-100 flex flex-col gap-2.5">
                {/* Popover Header */}
                <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-indigo-600" />
                    <span className="text-xs font-extrabold text-slate-900 tracking-tight">
                      Location & Currency
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      playPop();
                      setPlacePickerOpen(false);
                    }}
                    className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Auto-Detect My Location Button */}
                <button
                  type="button"
                  onClick={handleResetAutoDetect}
                  disabled={isDetectingPlace}
                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl bg-gradient-to-r from-indigo-50 to-violet-50 hover:from-indigo-100 hover:to-violet-100 border border-indigo-200/70 text-indigo-800 text-xs font-bold transition-all shadow-2xs active:scale-98 group"
                >
                  <div className="flex items-center gap-2">
                    <LocateFixed className="w-3.5 h-3.5 text-indigo-600 group-hover:scale-110 transition-transform" />
                    <span>
                      {isDetectingPlace ? 'Detecting Location...' : 'Auto-Detect My Location'}
                    </span>
                  </div>
                  {selectedPlace?.isAuto && (
                    <span className="text-[10px] font-black text-indigo-700 bg-white/80 px-1.5 py-0.5 rounded-full border border-indigo-200">
                      Active
                    </span>
                  )}
                </button>

                {/* Search Input */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search city, country, currency..."
                    value={placeSearchQuery}
                    onChange={(e) => setPlaceSearchQuery(e.target.value)}
                    autoFocus
                    className="w-full text-xs pl-8 pr-7 py-1.5 rounded-xl border border-slate-200/90 bg-slate-50/80 focus:bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 text-slate-800 placeholder-slate-400"
                  />
                  {placeSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setPlaceSearchQuery('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {/* Scrollable Places List */}
                <div className="max-h-56 overflow-y-auto custom-scrollbar space-y-1 pr-0.5">
                  {filteredPlaces.length === 0 ? (
                    <div className="p-3 text-center">
                      <p className="text-xs text-slate-500 font-medium">
                        No popular cities matching "{placeSearchQuery}"
                      </p>
                      {placeSearchQuery.trim() && (
                        <button
                          type="button"
                          onClick={() => handleSelectCustomPlace(placeSearchQuery)}
                          className="mt-2 w-full text-xs font-bold text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 py-1.5 px-2.5 rounded-xl border border-indigo-200 transition-all flex items-center justify-center gap-1.5"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Use "{placeSearchQuery.trim()}" as custom place</span>
                        </button>
                      )}
                    </div>
                  ) : (
                    filteredPlaces.map((place) => {
                      const isSelected =
                        selectedPlace?.city?.toLowerCase() === place.city.toLowerCase() &&
                        selectedPlace?.currency === place.currency;
                      return (
                        <button
                          key={place.label}
                          type="button"
                          onClick={() => handleSelectPlace(place)}
                          className={`w-full flex items-center justify-between p-2 rounded-xl text-left transition-all text-xs ${
                            isSelected
                              ? 'bg-indigo-600 text-white font-bold shadow-2xs'
                              : 'hover:bg-slate-100 text-slate-800 font-medium'
                          }`}
                        >
                          <div className="min-w-0 pr-2">
                            <div className="truncate flex items-center gap-1.5">
                              <span>{place.label}</span>
                            </div>
                            <span
                              className={`text-[10px] block truncate ${
                                isSelected ? 'text-indigo-100' : 'text-slate-400'
                              }`}
                            >
                              {place.timeZone}
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <span
                              className={`text-[11px] font-black px-1.5 py-0.5 rounded-lg border ${
                                isSelected
                                  ? 'bg-white/20 text-white border-white/30'
                                  : 'bg-slate-100 text-slate-700 border-slate-200'
                              }`}
                            >
                              {place.symbol} {place.currency}
                            </span>
                            {isSelected && <Check className="w-3.5 h-3.5 text-white" />}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          {/* User Profile Pill */}
          <div
            title={`Signed in as ${currentUser?.email}`}
            className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/85 border border-slate-200/80 shadow-2xs text-xs"
          >
            <div className="w-5 h-5 rounded-full bg-gradient-to-tr from-indigo-600 to-violet-600 text-white text-[10px] font-black flex items-center justify-center shrink-0">
              {initialLetter}
            </div>
            <span className="font-bold text-slate-800 truncate max-w-[90px]">
              {currentUser?.name || currentUser?.email?.split('@')[0]}
            </span>
          </div>

          {/* Sound On / Mute Toggle Button */}
          <button
            onClick={handleSoundToggle}
            title={soundOn ? 'Sound Effects Enabled (Click to Mute)' : 'Sound Effects Muted (Click to Enable)'}
            className={`p-2 rounded-xl border transition-all duration-150 shadow-2xs active:scale-95 ${
              soundOn
                ? 'bg-white/90 text-indigo-600 border-indigo-200/80 hover:bg-white'
                : 'bg-slate-100 text-slate-400 border-slate-200 hover:text-slate-600'
            }`}
          >
            {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          {/* Paste Receipt Button */}
          <button
            onClick={handleOpenReceipt}
            className="px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:text-slate-900 bg-white/85 hover:bg-white border border-slate-200/80 rounded-xl flex items-center gap-1.5 transition-all shadow-2xs active:scale-95"
          >
            <FileText className="w-3.5 h-3.5 text-indigo-600" />
            <span className="hidden md:inline">Paste Receipt</span>
            <span className="md:hidden">Receipt</span>
          </button>

          {/* + Add Subscription Button */}
          <button
            onClick={handleOpenAdd}
            className="px-3 py-1.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl flex items-center gap-1.5 transition-all shadow-xs active:scale-95"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Add Subscription</span>
            <span className="md:hidden">Add</span>
          </button>

          {/* Logout Button */}
          <button
            onClick={handleLogout}
            title="Log out of SubGuard"
            className="p-2 text-slate-400 hover:text-rose-600 bg-white/85 hover:bg-rose-50 border border-slate-200/80 rounded-xl transition-all shadow-2xs active:scale-95"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* 3. Main View Switch: Subscriptions Dashboard vs Expenses Focus View */}
      {activeView === 'expenses' ? (
        <ExpensesFocusView
          expensesData={expensesData}
          subscriptions={subscriptions}
          refresh={fetchData}
          onBack={() => handleViewSwitch('subscriptions')}
          currencySymbol={selectedPlace?.symbol || '$'}
        />
      ) : (
        <>
          {/* 3a. Compact KPI + Alert Strip (shrink-0) */}
          <div className="shrink-0 px-4 pt-2.5 pb-1 space-y-2">
            <KpiHeader
              dashboard={dashboard}
              expensesSummary={expensesData?.summary || expensesData}
              currencySymbol={selectedPlace?.symbol || '$'}
            />
            <LiveAlertStrip
              priceHikes={priceHikes}
              renewals={dashboard?.upcomingRenewals || []}
              refresh={fetchData}
              subscriptionsCount={subscriptions.length}
              currencySymbol={selectedPlace?.symbol || '$'}
            />
          </div>

          {/* 3b. Main Bento Grid (flex-1 min-h-0 grid with zero outer screen scroll) */}
          <main className="flex-1 min-h-0 px-4 py-2 grid grid-cols-1 lg:grid-cols-12 gap-3 overflow-hidden">
            {/* Left Column (lg:col-span-7 flex flex-col min-h-0): Renewal Timeline Card */}
            <div className="lg:col-span-7 flex flex-col min-h-0 relative">
              <RenewalTimeline
                subscriptions={subscriptions}
                priceHikes={priceHikes}
                searchQuery={searchQuery}
                openDrawer={openDrawer}
                refresh={fetchData}
                currencySymbol={selectedPlace?.symbol || '$'}
              />
            </div>

            {/* Right Column (lg:col-span-5 flex flex-col min-h-0 gap-2.5) */}
            <div className="lg:col-span-5 flex flex-col min-h-0 gap-2.5">
              {/* Top Quick-Add Templates Strip (shrink-0) */}
              <QuickAddTemplates refresh={fetchData} currencySymbol={selectedPlace?.symbol || '$'} />

              {/* Main 3-Tab Right Panel (Spend Insights, Daily Expenses & Alerts) */}
              <RightPanelTabs
                dashboard={dashboard}
                subscriptions={subscriptions}
                settings={notificationSettings}
                logs={alertLogs}
                expensesData={expensesData}
                refresh={fetchData}
                selectedPlace={selectedPlace}
                onOpenPlacePicker={() => setPlacePickerOpen(true)}
              />
            </div>
          </main>
        </>
      )}

      {/* 5. Slide-Over Detail Drawer */}
      {selectedSub && (
        <SubscriptionDrawer
          sub={selectedSub}
          onClose={closeDrawer}
          refresh={fetchData}
          currencySymbol={selectedPlace?.symbol || '$'}
        />
      )}

      {/* 6. Modals */}
      <AddSubscriptionModal
        isOpen={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onAdded={fetchData}
        defaultCurrency={selectedPlace?.currency || 'USD'}
        currencySymbol={selectedPlace?.symbol || '$'}
      />

      <ReceiptParserModal
        isOpen={receiptModalOpen}
        onClose={() => setReceiptModalOpen(false)}
        onParsed={fetchData}
      />
    </div>
  );
}
