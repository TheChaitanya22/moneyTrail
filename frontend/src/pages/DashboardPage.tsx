import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowDownRight, ArrowUpRight, Wallet, PieChart as PieChartIcon,
  TrendingUp, Eye, EyeOff, Layers, Landmark, Trophy
} from 'lucide-react';
import {
  PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend
} from 'recharts';
import { apiFetch } from '../api/client';
import { Account } from '../types';
import { formatINR } from '../utils/formatters';

interface SummaryData {
  month: string;
  totalSpent: number;
  totalReceived: number;
  netSavings: number;
  totalTransactions: number;
}

interface CategorySpend {
  categoryId: string;
  categoryName: string;
  color: string;
  icon: string;
  totalAmount: number;
  percentage: number;
}

interface ModeSpend {
  paymentMode: string;
  totalAmount: number;
  transactionCount: number;
  percentage: number;
}

interface TopPayee {
  payeeName: string;
  totalAmount: number;
  transactionCount: number;
}

interface MonthlyTrend {
  month: string;
  spent: number;
  received: number;
  netSavings: number;
}

interface AccountSpend {
  accountId: string;
  accountName: string;
  bankName: string;
  totalSpent: number;
  transactionCount: number;
}

export const DashboardPage: React.FC = () => {
  const [selectedMonth, setSelectedMonth] = useState('2026-11');
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [showReceived, setShowReceived] = useState(false);
  const [showNetSavings, setShowNetSavings] = useState(false);

  // 1. Fetch Accounts for filter
  const { data: accounts = [] } = useQuery({
    queryKey: ['accounts'],
    queryFn: () => apiFetch<Account[]>('/accounts'),
  });

  // 2. Fetch Summary Metrics
  const { data: summary } = useQuery({
    queryKey: ['dashboard', 'summary', selectedMonth, selectedAccountId],
    queryFn: () => {
      const p = new URLSearchParams({ month: selectedMonth });
      if (selectedAccountId) p.set('accountId', selectedAccountId);
      return apiFetch<SummaryData>(`/dashboard/summary?${p.toString()}`);
    },
  });

  // 3. Fetch Spend by Category
  const { data: categoryData = [] } = useQuery({
    queryKey: ['dashboard', 'category', selectedMonth, selectedAccountId],
    queryFn: () => {
      const p = new URLSearchParams({ month: selectedMonth });
      if (selectedAccountId) p.set('accountId', selectedAccountId);
      return apiFetch<CategorySpend[]>(`/dashboard/spend-by-category?${p.toString()}`);
    },
  });

  // 4. Fetch Spend by Payment Mode
  const { data: modeData = [] } = useQuery({
    queryKey: ['dashboard', 'mode', selectedMonth, selectedAccountId],
    queryFn: () => {
      const p = new URLSearchParams({ month: selectedMonth });
      if (selectedAccountId) p.set('accountId', selectedAccountId);
      return apiFetch<ModeSpend[]>(`/dashboard/spend-by-mode?${p.toString()}`);
    },
  });

  // 5. Fetch Top Payees
  const { data: topPayees = [] } = useQuery({
    queryKey: ['dashboard', 'top-payees', selectedMonth, selectedAccountId],
    queryFn: () => {
      const p = new URLSearchParams({ month: selectedMonth, limit: '5' });
      if (selectedAccountId) p.set('accountId', selectedAccountId);
      return apiFetch<TopPayee[]>(`/dashboard/top-payees?${p.toString()}`);
    },
  });

  // 6. Fetch Monthly Trend (6 months)
  const { data: trendData = [] } = useQuery({
    queryKey: ['dashboard', 'trend'],
    queryFn: () => apiFetch<MonthlyTrend[]>('/dashboard/monthly-trend?months=6'),
  });

  // 7. Fetch Spend by Account
  const { data: accountSpendData = [] } = useQuery({
    queryKey: ['dashboard', 'account-spend', selectedMonth],
    queryFn: () => apiFetch<AccountSpend[]>(`/dashboard/spend-by-account?month=${selectedMonth}`),
  });

  return (
    <div className="space-y-6">
      {/* Header with Filters */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Financial Dashboard</h1>
          <p className="text-sm text-slate-400">
            Insights across WHERE you spend, HOW you spend, and HOW MUCH you save.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedAccountId}
            onChange={(e) => setSelectedAccountId(e.target.value)}
            className="bg-slate-900 border border-slate-700 text-slate-200 text-xs rounded-lg px-3 py-1.5 focus:outline-none focus:border-emerald-500"
          >
            <option value="">All Bank Accounts</option>
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.name} ({acc.bankName})
              </option>
            ))}
          </select>

          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="bg-slate-900 border border-slate-700 text-slate-200 text-xs rounded-lg px-3 py-1.5 focus:outline-none focus:border-emerald-500"
          />
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Total Spent */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium uppercase tracking-wider">Total Spent (Outflow)</span>
            <div className="p-2 bg-rose-500/10 text-rose-400 rounded-lg">
              <ArrowDownRight className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-slate-100 font-mono">
              {formatINR(summary?.totalSpent || 0)}
            </div>
            <p className="text-[11px] text-slate-500 mt-1">Debited this month</p>
          </div>
        </div>

        {/* Total Received with Eye Toggle */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-400">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium uppercase tracking-wider">Total Received (Inflow)</span>
              <button
                type="button"
                onClick={() => setShowReceived((p) => !p)}
                className="text-slate-400 hover:text-emerald-400 transition-colors p-0.5 rounded cursor-pointer"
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
              {showReceived ? formatINR(summary?.totalReceived || 0) : '₹ ••••••'}
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              {showReceived ? 'Credited this month' : 'Click eye to reveal'}
            </p>
          </div>
        </div>

        {/* Net Savings with Eye Toggle */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-400">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium uppercase tracking-wider">Net Savings</span>
              <button
                type="button"
                onClick={() => setShowNetSavings((p) => !p)}
                className="text-slate-400 hover:text-blue-400 transition-colors p-0.5 rounded cursor-pointer"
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
              {showNetSavings ? formatINR(summary?.netSavings || 0) : '₹ ••••••'}
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              {showNetSavings ? 'Inflow minus outflow' : 'Click eye to reveal'}
            </p>
          </div>
        </div>
      </div>

      {/* Row 1: Spend by Category (Donut) & Top Payees Leaderboard */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Category Donut Chart (3 cols) */}
        <div className="lg:col-span-3 bg-slate-900/60 border border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <PieChartIcon className="w-4 h-4 text-emerald-400" />
              <h3 className="font-semibold text-sm text-slate-100">Spend by Category</h3>
            </div>
            <span className="text-xs text-slate-400">
              {categoryData.length} categories active
            </span>
          </div>

          {categoryData.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-slate-500 text-xs text-center">
              No expenses recorded for this month.
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row items-center gap-6">
              <div className="w-full sm:w-1/2 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryData}
                      dataKey="totalAmount"
                      nameKey="categoryName"
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={85}
                      paddingAngle={3}
                    >
                      {categoryData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <RechartsTooltip
                      formatter={(val: number) => [formatINR(val), 'Spent']}
                      contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              {/* Category Breakdown Legend */}
              <div className="w-full sm:w-1/2 space-y-2 text-xs">
                {categoryData.slice(0, 6).map((cat) => (
                  <div key={cat.categoryName} className="flex items-center justify-between">
                    <div className="flex items-center gap-2 truncate">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: cat.color }} />
                      <span className="text-slate-300 truncate">{cat.categoryName}</span>
                    </div>
                    <div className="text-right whitespace-nowrap">
                      <span className="font-semibold text-slate-200">{formatINR(cat.totalAmount)}</span>
                      <span className="ml-2 text-slate-500 text-[10px]">{cat.percentage}%</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Top 5 Payees Leaderboard (2 cols) */}
        <div className="lg:col-span-2 bg-slate-900/60 border border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-400" />
            <h3 className="font-semibold text-sm text-slate-100">Top 5 Payees</h3>
          </div>

          {topPayees.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-slate-500 text-xs">
              No payees recorded this month.
            </div>
          ) : (
            <div className="space-y-3">
              {topPayees.map((payee, idx) => (
                <div
                  key={payee.payeeName}
                  className="flex items-center justify-between p-2.5 bg-slate-950/60 border border-slate-800/80 rounded-xl text-xs"
                >
                  <div className="flex items-center gap-3 truncate">
                    <span className="w-6 h-6 rounded-full bg-slate-800 flex items-center justify-center font-bold text-slate-300 text-[11px] shrink-0">
                      {idx + 1}
                    </span>
                    <div className="truncate">
                      <h4 className="font-medium text-slate-200 truncate">{payee.payeeName}</h4>
                      <p className="text-[10px] text-slate-500">{payee.transactionCount} transactions</p>
                    </div>
                  </div>
                  <div className="font-bold text-slate-100 font-mono whitespace-nowrap">
                    {formatINR(payee.totalAmount)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Row 2: Month-over-Month Cashflow Trend & How You Spend (Modes) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Month-over-Month Trend */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-blue-400" />
              <h3 className="font-semibold text-sm text-slate-100">Inflow vs Outflow Trend (Last 6 Months)</h3>
            </div>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="month" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} tickFormatter={(v) => `₹${v / 1000}k`} />
                <RechartsTooltip
                  formatter={(val: number) => formatINR(val)}
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px' }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                <Bar dataKey="received" name="Received (Inflow)" fill="#10B981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="spent" name="Spent (Outflow)" fill="#F43F5E" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* How You Spend: Payment Modes (UPI vs Card vs ATM vs Transfer) */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-purple-400" />
              <h3 className="font-semibold text-sm text-slate-100">Payment Modes (How You Spend)</h3>
            </div>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={modeData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis type="number" stroke="#64748b" fontSize={11} tickFormatter={(v) => `₹${v / 1000}k`} />
                <YAxis dataKey="paymentMode" type="category" stroke="#64748b" fontSize={11} />
                <RechartsTooltip
                  formatter={(val: number) => [formatINR(val), 'Amount']}
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px' }}
                />
                <Bar dataKey="totalAmount" name="Spend" fill="#8B5CF6" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 3: Spend by Bank Account (ICICI vs Bank of India) */}
      {accountSpendData.length > 0 && (
        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 space-y-3">
          <div className="flex items-center gap-2">
            <Landmark className="w-4 h-4 text-emerald-400" />
            <h3 className="font-semibold text-sm text-slate-100">Spend by Bank Account</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {accountSpendData.map((acc) => (
              <div key={acc.accountId} className="p-4 bg-slate-950/60 border border-slate-800 rounded-xl">
                <div className="text-xs text-slate-400">{acc.bankName}</div>
                <h4 className="font-semibold text-sm text-slate-200 mt-0.5">{acc.accountName}</h4>
                <div className="text-lg font-bold text-slate-100 font-mono mt-2">
                  {formatINR(acc.totalSpent)}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">{acc.transactionCount} debits</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
