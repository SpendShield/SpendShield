import React, { useState } from 'react';
import { PieChart, Bell, Receipt } from 'lucide-react';
import SpendInsights from './SpendInsights.jsx';
import AlertCenter from './AlertCenter.jsx';
import ExpenseTracker from './ExpenseTracker.jsx';
import { playPop } from '../utils/soundEffects.js';

export default function RightPanelTabs({
  dashboard,
  subscriptions = [],
  settings,
  logs = [],
  expensesData,
  refresh,
  selectedPlace,
  onOpenPlacePicker,
}) {
  const [activeTab, setActiveTab] = useState('insights'); // 'insights' | 'expenses' | 'alerts'

  const handleTabSwitch = (tab) => {
    playPop();
    setActiveTab(tab);
  };

  const currencySymbol = selectedPlace?.symbol || '$';

  return (
    <div className="bg-white/80 backdrop-blur-md border border-white/70 shadow-sm rounded-2xl flex flex-col min-h-0 h-full p-3.5">
      {/* 3-Tab Pill Switcher at top of card */}
      <div className="flex bg-slate-100/90 p-1 rounded-xl gap-1 shrink-0 mb-3 border border-slate-200/50">
        <button
          onClick={() => handleTabSwitch('insights')}
          className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all duration-150 ${
            activeTab === 'insights'
              ? 'bg-white text-indigo-600 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <PieChart className="w-3.5 h-3.5" />
          <span className="truncate">Spend Insights</span>
        </button>

        <button
          onClick={() => handleTabSwitch('expenses')}
          className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all duration-150 ${
            activeTab === 'expenses'
              ? 'bg-white text-indigo-600 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Receipt className="w-3.5 h-3.5 text-violet-600" />
          <span className="truncate">Daily Expenses</span>
        </button>

        <button
          onClick={() => handleTabSwitch('alerts')}
          className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all duration-150 relative ${
            activeTab === 'alerts'
              ? 'bg-white text-indigo-600 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Bell className="w-3.5 h-3.5" />
          <span className="truncate">Alerts</span>
          {logs && logs.length > 0 && (
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>
          )}
        </button>
      </div>

      {/* Tab Content - Scrollable strictly within this panel */}
      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-0.5">
        {activeTab === 'insights' ? (
          <SpendInsights
            dashboard={dashboard}
            subscriptions={subscriptions}
            expensesSummary={expensesData?.summary || expensesData}
            currencySymbol={currencySymbol}
          />
        ) : activeTab === 'expenses' ? (
          <ExpenseTracker
            expensesData={expensesData}
            refresh={refresh}
            currencySymbol={currencySymbol}
          />
        ) : (
          <AlertCenter
            settings={settings}
            logs={logs}
            refresh={refresh}
            selectedPlace={selectedPlace}
            onOpenPlacePicker={onOpenPlacePicker}
          />
        )}
      </div>
    </div>
  );
}
