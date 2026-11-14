import React, { useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Wallet, PieChart, TrendingUp, Eye, EyeOff } from 'lucide-react';
import { formatINR } from '../utils/formatters';

export const DashboardPage: React.FC = () => {
  const [selectedMonth, setSelectedMonth] = useState('2026-11');
  const [showReceived, setShowReceived] = useState(false);
  const [showNetSavings, setShowNetSavings] = useState(false);

  return (
    <div className="space-y-6">
      {/* Header with Month Selector */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Financial Dashboard</h1>
          <p className="text-sm text-slate-400">Track spending, payment modes, and monthly trends across your accounts.</p>
        </div>
        <div className="flex items-center gap-3">
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="bg-slate-900 border border-slate-700 text-slate-200 text-sm rounded-lg px-3 py-1.5 focus:outline-none focus:border-emerald-500"
          />
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Total Spent (Always visible) */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-sm font-medium">Total Spent (Outflow)</span>
            <div className="p-2 bg-rose-500/10 text-rose-400 rounded-lg">
              <ArrowDownRight className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-slate-100">{formatINR(0)}</div>
            <p className="text-xs text-slate-500 mt-1">Debited this month</p>
          </div>
        </div>

        {/* Total Received (Inflow) with Privacy Toggle */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-400">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">Total Received (Inflow)</span>
              <button
                type="button"
                onClick={() => setShowReceived((prev) => !prev)}
                className="text-slate-400 hover:text-emerald-400 transition-colors p-1 rounded-md hover:bg-slate-800 cursor-pointer"
                title={showReceived ? 'Hide amount' : 'Show amount'}
              >
                {showReceived ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <div className="p-2 bg-emerald-500/10 text-emerald-400 rounded-lg">
              <ArrowUpRight className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-emerald-400 font-mono tracking-tight">
              {showReceived ? formatINR(0) : '₹ ••••••'}
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {showReceived ? 'Credited this month' : 'Click eye icon to reveal'}
            </p>
          </div>
        </div>

        {/* Net Savings with Privacy Toggle */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-400">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">Net Savings</span>
              <button
                type="button"
                onClick={() => setShowNetSavings((prev) => !prev)}
                className="text-slate-400 hover:text-blue-400 transition-colors p-1 rounded-md hover:bg-slate-800 cursor-pointer"
                title={showNetSavings ? 'Hide amount' : 'Show amount'}
              >
                {showNetSavings ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <div className="p-2 bg-blue-500/10 text-blue-400 rounded-lg">
              <Wallet className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-blue-400 font-mono tracking-tight">
              {showNetSavings ? formatINR(0) : '₹ ••••••'}
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {showNetSavings ? 'Inflow minus outflow' : 'Click eye icon to reveal'}
            </p>
          </div>
        </div>
      </div>

      {/* Chart Placeholders */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6 flex flex-col items-center justify-center min-h-[300px] text-center">
          <PieChart className="w-12 h-12 text-slate-600 mb-3" />
          <h3 className="font-medium text-slate-300">Spend by Category</h3>
          <p className="text-xs text-slate-500 max-w-xs mt-1">
            Import statements to visualize spending breakdown by category.
          </p>
        </div>

        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6 flex flex-col items-center justify-center min-h-[300px] text-center">
          <TrendingUp className="w-12 h-12 text-slate-600 mb-3" />
          <h3 className="font-medium text-slate-300">Month-over-Month Trend</h3>
          <p className="text-xs text-slate-500 max-w-xs mt-1">
            Historical inflow vs outflow comparison across previous months.
          </p>
        </div>
      </div>
    </div>
  );
};
