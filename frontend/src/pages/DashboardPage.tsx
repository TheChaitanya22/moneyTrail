import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'motion/react';
import { Eye, EyeOff, ChevronDown, ArrowRight, Sparkles, Users } from 'lucide-react';
import {
  PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip,
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  AreaChart, Area, Line
} from 'recharts';
import { apiFetch } from '../api/client';
import { useTheme } from '../context/ThemeContext';
import { Account, PersonalInsights } from '../types';
import { formatINR } from '../utils/formatters';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { PrivacyValue } from '../components/ui/PrivacyValue';
import { PageTransition } from '../components/ui/PageTransition';

interface SummaryData {
  month: string;
  totalSpent: number;
  grossSpent?: number;
  reimbursedTotal?: number;
  pendingSplitTotal?: number;
  totalReceived: number;
  netSavings: number;
  savingsRate?: number;
  totalTransactions: number;
}

interface MonthlyTrend {
  month: string;
  spent: number;
  received: number;
  netSavings: number;
}

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { theme } = useTheme();
  const currentMonthFallback = new Date().toISOString().slice(0, 7);

  const [selectedMonth, setSelectedMonth] = useState(currentMonthFallback);
  const [monthInitialized, setMonthInitialized] = useState(false);
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [excludeTransfers, setExcludeTransfers] = useState(true);
  const [excludeInvestments, setExcludeInvestments] = useState(true);
  const [expandedCat, setExpandedCat] = useState<string | null>('Food');
  const [channelTab, setChannelTab] = useState<'modes' | 'accounts' | 'payees'>('modes');
  const [hoverDay, setHoverDay] = useState<{ day: number; amount: number; count: number } | null>(null);

  const [showReceived, setShowReceived] = useState(() => localStorage.getItem('mt_show_received') === 'true');
  const [showNetSavings, setShowNetSavings] = useState(() => localStorage.getItem('mt_show_savings') === 'true');

  useEffect(() => {
    localStorage.setItem('mt_show_received', String(showReceived));
  }, [showReceived]);

  useEffect(() => {
    localStorage.setItem('mt_show_savings', String(showNetSavings));
  }, [showNetSavings]);

  const { data: availableMonths = [] } = useQuery({
    queryKey: ['dashboard', 'available-months'],
    queryFn: () => apiFetch<string[]>('/dashboard/available-months'),
  });

  useEffect(() => {
    if (!monthInitialized && availableMonths.length > 0) {
      setSelectedMonth(availableMonths[0]);
      setMonthInitialized(true);
    }
  }, [availableMonths, monthInitialized]);

  const { data: accounts = [] } = useQuery({
    queryKey: ['accounts'],
    queryFn: () => apiFetch<Account[]>('/accounts'),
  });

  const buildParams = (extra?: Record<string, string>) => {
    const p = new URLSearchParams({
      month: selectedMonth,
      excludeTransfers: String(excludeTransfers),
      excludeInvestments: String(excludeInvestments),
      ...extra,
    });
    if (selectedAccountId) p.set('accountId', selectedAccountId);
    return p.toString();
  };

  // Preserve active month and account filters on every drill-down into /transactions
  const buildTxUrl = (extra: Record<string, string>) => {
    const [y, m] = selectedMonth.split('-').map(Number);
    const p = new URLSearchParams(extra);
    if (y && m) {
      const lastDay = new Date(y, m, 0).getDate();
      p.set('startDate', `${selectedMonth}-01`);
      p.set('endDate', `${selectedMonth}-${String(lastDay).padStart(2, '0')}`);
    }
    if (selectedAccountId) p.set('accountId', selectedAccountId);
    return `/transactions?${p.toString()}`;
  };

  const { data: summary } = useQuery({
    queryKey: ['dashboard', 'summary', selectedMonth, selectedAccountId, excludeTransfers, excludeInvestments],
    queryFn: () => apiFetch<SummaryData>(`/dashboard/summary?${buildParams()}`),
  });

  const { data: insights } = useQuery({
    queryKey: ['dashboard', 'insights', selectedMonth, selectedAccountId, excludeTransfers, excludeInvestments],
    queryFn: () => apiFetch<PersonalInsights>(`/dashboard/insights?${buildParams()}`),
  });

  const { data: trendData = [] } = useQuery({
    queryKey: ['dashboard', 'trend', selectedAccountId, excludeTransfers, excludeInvestments],
    queryFn: () => {
      const p = new URLSearchParams({
        months: '6',
        excludeTransfers: String(excludeTransfers),
        excludeInvestments: String(excludeInvestments),
      });
      if (selectedAccountId) p.set('accountId', selectedAccountId);
      return apiFetch<MonthlyTrend[]>(`/dashboard/monthly-trend?${p.toString()}`);
    },
  });

  const isDark = theme === 'dark';
  const chartColors = {
    grid: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(24,24,27,0.06)',
    axis: isDark ? '#8B909A' : '#6C6B66',
    tooltipBg: isDark ? '#13151A' : '#FFFFFF',
    tooltipBorder: isDark ? 'rgba(255,255,255,0.14)' : 'rgba(24,24,27,0.12)',
    tooltipText: isDark ? '#F4F4F5' : '#18181B',
    outflow: isDark ? '#E4E4E7' : '#18181B',
    inflow: isDark ? '#34D399' : '#15803D',
    weekend: isDark ? '#F59E0B' : '#B45309',
    weekday: isDark ? '#272A30' : '#D6D3CB',
    prevLine: isDark ? '#6B7280' : '#A1A1AA',
  };

  const categories = insights?.categoryBreakdown || [];
  const cumulativeSeries = insights?.cumulativeSeries || [];
  const calendarDays = insights?.calendarDays || [];
  const weekdayStats = insights?.weekdayStats || [];
  const ticketTiers = insights?.ticketTiers || [];
  const repeatHabits = insights?.repeatHabits || [];
  const modeBreakdown = insights?.modeBreakdown || [];
  const accountBreakdown = insights?.accountBreakdown || [];
  const topPayees = insights?.topPayees || [];

  const reimbursedTotal = summary?.reimbursedTotal ?? insights?.reimbursedTotal ?? 0;
  const pendingSplitTotal = summary?.pendingSplitTotal ?? insights?.pendingSplitTotal ?? 0;
  const grossSpent = summary?.grossSpent ?? insights?.grossSpent ?? summary?.totalSpent ?? 0;

  const weekendRatio =
    insights && insights.weekdayAvgDaily > 0
      ? (insights.weekendAvgDaily / insights.weekdayAvgDaily).toFixed(1)
      : null;

  // Compare cumulative spend at latest active day
  const latestActivePoint = [...cumulativeSeries].reverse().find((p) => p.currentCumulative !== null);
  const pacingDiff =
    latestActivePoint &&
    latestActivePoint.currentCumulative !== null &&
    latestActivePoint.previousCumulative !== null
      ? latestActivePoint.currentCumulative - latestActivePoint.previousCumulative
      : null;

  return (
    <PageTransition className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-wider" style={{ color: 'var(--mt-muted)' }}>
            Personal Ledger &middot; {selectedMonth}
          </div>
          <h1 className="font-heading text-2xl sm:text-3xl font-semibold tracking-tight mt-0.5">
            Your Month at a Glance
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg border cursor-pointer select-none mt-press"
            style={{ backgroundColor: 'var(--mt-surface)', borderColor: 'var(--mt-border)', boxShadow: 'var(--mt-shadow-card)' }}
          >
            <input
              type="checkbox"
              checked={excludeTransfers}
              onChange={(e) => setExcludeTransfers(e.target.checked)}
              className="accent-current"
            />
            <span>Exclude Self-Transfers</span>
          </label>

          <label
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg border cursor-pointer select-none mt-press"
            style={{ backgroundColor: 'var(--mt-surface)', borderColor: 'var(--mt-border)', boxShadow: 'var(--mt-shadow-card)' }}
          >
            <input
              type="checkbox"
              checked={excludeInvestments}
              onChange={(e) => setExcludeInvestments(e.target.checked)}
              className="accent-current"
            />
            <span>Exclude Investments</span>
          </label>

          <select
            value={selectedAccountId}
            onChange={(e) => setSelectedAccountId(e.target.value)}
            className="px-3 py-1.5 rounded-lg border text-xs focus:outline-none"
            style={{
              backgroundColor: 'var(--mt-surface)',
              borderColor: 'var(--mt-border)',
              color: 'var(--mt-text)',
              boxShadow: 'var(--mt-shadow-card)',
            }}
          >
            <option value="">All Accounts</option>
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.name} (&bull;&bull;{acc.accountNumberLast4})
              </option>
            ))}
          </select>

          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="px-3 py-1.5 rounded-lg border text-xs focus:outline-none"
            style={{
              backgroundColor: 'var(--mt-surface)',
              borderColor: 'var(--mt-border)',
              color: 'var(--mt-text)',
              boxShadow: 'var(--mt-shadow-card)',
            }}
          />
        </div>
      </div>

      {/* Quick Action / Status Chips (Uncategorized + Friend Splits) */}
      {(insights?.uncategorizedCount || 0) > 0 || reimbursedTotal > 0 || pendingSplitTotal > 0 ? (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {(insights?.uncategorizedCount || 0) > 0 && (
            <button
              type="button"
              onClick={() => navigate('/rules')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-medium cursor-pointer mt-press"
              style={{
                backgroundColor: 'var(--mt-amber-soft)',
                borderColor: 'var(--mt-border)',
                color: 'var(--mt-amber)',
              }}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{insights?.uncategorizedCount} uncategorized transaction{insights?.uncategorizedCount === 1 ? '' : 's'} need review</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          )}
          {reimbursedTotal > 0 && (
            <button
              type="button"
              onClick={() => navigate(buildTxUrl({ direction: 'DEBIT' }))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-medium cursor-pointer mt-press"
              style={{
                backgroundColor: 'var(--mt-good-soft)',
                borderColor: 'var(--mt-border)',
                color: 'var(--mt-good)',
              }}
            >
              <Users className="w-3.5 h-3.5" />
              <span>{formatINR(reimbursedTotal)} reimbursed by friends</span>
            </button>
          )}
          {pendingSplitTotal > 0 && (
            <button
              type="button"
              onClick={() => navigate(buildTxUrl({ direction: 'DEBIT' }))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-medium cursor-pointer mt-press"
              style={{
                backgroundColor: 'var(--mt-blue-soft)',
                borderColor: 'var(--mt-border)',
                color: 'var(--mt-blue)',
              }}
            >
              <Users className="w-3.5 h-3.5" />
              <span>{formatINR(pendingSplitTotal)} pending from friends</span>
            </button>
          )}
        </div>
      ) : null}

      {/* TIER 1: Unified 3-Column KPI Strip */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: EASE_OUT }}
        className="mt-card grid grid-cols-1 md:grid-cols-3 rounded-2xl divide-y md:divide-y-0 md:divide-x overflow-hidden"
      >
        <div className="p-5" style={{ borderColor: 'var(--mt-border)' }}>
          <div className="flex items-center justify-between">
            <span className="text-xs" style={{ color: 'var(--mt-muted)' }}>
              {reimbursedTotal > 0 || pendingSplitTotal > 0 ? 'Net Personal Spend' : 'Total Spent'}
            </span>
            {(reimbursedTotal > 0 || pendingSplitTotal > 0) && (
              <span
                className="text-[11px] font-mono-num px-1.5 py-0.5 rounded"
                style={{ backgroundColor: 'var(--mt-surface-soft)', color: 'var(--mt-muted)' }}
              >
                Gross {formatINR(grossSpent)}
              </span>
            )}
          </div>
          <div className="text-2xl sm:text-[26px] font-semibold tracking-tight mt-1">
            <AnimatedNumber value={summary?.totalSpent || 0} />
          </div>
          <div className="text-xs mt-1.5" style={{ color: 'var(--mt-muted)' }}>
            {insights ? `~${formatINR(insights.dailyAverage)}/day across ${insights.activeDaysCount} days` : 'Debited this month'}
          </div>
        </div>

        <div className="p-5" style={{ borderColor: 'var(--mt-border)' }}>
          <div className="flex items-center justify-between">
            <span className="text-xs" style={{ color: 'var(--mt-muted)' }}>Total Received</span>
            <button
              type="button"
              onClick={() => setShowReceived((p) => !p)}
              className="p-1 rounded-md cursor-pointer mt-press"
              style={{ color: 'var(--mt-muted)' }}
              title={showReceived ? 'Hide amount' : 'Reveal amount'}
            >
              {showReceived ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>
          <div className="text-2xl sm:text-[26px] font-semibold tracking-tight mt-1" style={{ color: 'var(--mt-good)' }}>
            <PrivacyValue amount={summary?.totalReceived || 0} visible={showReceived} />
          </div>
          <div className="text-xs mt-1.5" style={{ color: 'var(--mt-muted)' }}>
            {showReceived ? 'Income (excludes friend splits & IPOs)' : 'Click eye to unblur'}
          </div>
        </div>

        <div className="p-5" style={{ borderColor: 'var(--mt-border)' }}>
          <div className="flex items-center justify-between">
            <span className="text-xs" style={{ color: 'var(--mt-muted)' }}>Net Cashflow</span>
            <button
              type="button"
              onClick={() => setShowNetSavings((p) => !p)}
              className="p-1 rounded-md cursor-pointer mt-press"
              style={{ color: 'var(--mt-muted)' }}
              title={showNetSavings ? 'Hide amount' : 'Reveal amount'}
            >
              {showNetSavings ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>
          <div className="text-2xl sm:text-[26px] font-semibold tracking-tight mt-1">
            <PrivacyValue amount={summary?.netSavings || 0} visible={showNetSavings} />
          </div>
          <div className="text-xs mt-1.5" style={{ color: 'var(--mt-muted)' }}>
            {showNetSavings
              ? summary?.savingsRate !== undefined && summary.totalReceived > 0
                ? `${summary.savingsRate}% savings rate`
                : 'Income minus spending'
              : 'Click eye to unblur'}
          </div>
        </div>
      </motion.div>

      {/* Personal Narrative + 3 Everyday Takeaways */}
      {insights && insights.totalSpent > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.05, ease: EASE_OUT }}
          className="mt-card rounded-2xl p-5 space-y-3.5"
        >
          <p className="text-sm leading-relaxed">
            Your personal spend in {selectedMonth} was <strong className="tabular">{formatINR(insights.totalSpent)}</strong>
            {insights.deltaVsLastMonth !== null && (
              <>
                {' '}&mdash;{' '}
                <strong style={{ color: insights.deltaVsLastMonth > 0 ? 'var(--mt-warn)' : 'var(--mt-good)' }}>
                  {formatINR(Math.abs(insights.deltaVsLastMonth))}{' '}
                  {insights.deltaVsLastMonth > 0 ? 'more' : 'less'}
                </strong>{' '}
                than the month before
              </>
            )}
            .
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
            <div
              className="rounded-xl border px-3.5 py-2.5"
              style={{ backgroundColor: 'var(--mt-surface-soft)', borderColor: 'var(--mt-border)' }}
            >
              <span className="font-medium">Small UPI taps:</span>{' '}
              <span style={{ color: 'var(--mt-muted)' }}>
                {insights.microSpendCount} payments under ₹200 totaled{' '}
              </span>
              <strong className="tabular">{formatINR(insights.microSpendTotal)}</strong>
            </div>

            <div
              className="rounded-xl border px-3.5 py-2.5"
              style={{ backgroundColor: 'var(--mt-surface-soft)', borderColor: 'var(--mt-border)' }}
            >
              <span className="font-medium">No-Spend Days:</span>{' '}
              <strong style={{ color: 'var(--mt-good)' }}>{insights.zeroSpendDaysCount} free days</strong>{' '}
              <span style={{ color: 'var(--mt-muted)' }}>
                (best streak: {insights.bestZeroSpendStreak} day{insights.bestZeroSpendStreak === 1 ? '' : 's'})
              </span>
            </div>

            <div
              className="rounded-xl border px-3.5 py-2.5"
              style={{ backgroundColor: 'var(--mt-surface-soft)', borderColor: 'var(--mt-border)' }}
            >
              <span className="font-medium">Weekend pace:</span>{' '}
              {weekendRatio ? (
                <>
                  <span style={{ color: 'var(--mt-muted)' }}>Sat&ndash;Sun avg is </span>
                  <strong style={{ color: 'var(--mt-amber)' }}>{weekendRatio}&times;</strong>
                  <span style={{ color: 'var(--mt-muted)' }}> your weekday avg</span>
                </>
              ) : (
                <span style={{ color: 'var(--mt-muted)' }}>
                  Avg {formatINR(insights.weekendAvgDaily)}/day on weekends
                </span>
              )}
            </div>
          </div>
        </motion.div>
      )}

      {/* Separate Investing, Trading & IPO Cashflow Card */}
      {insights && (insights.investedOut > 0 || insights.investmentWithdrawn > 0) && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.08, ease: EASE_OUT }}
          className="mt-card rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: '#0F766E' }} />
              <h2 className="text-sm font-semibold">Investing, Trading &amp; IPOs</h2>
              <span
                className="text-[11px] px-2 py-0.5 rounded border"
                style={{ backgroundColor: 'var(--mt-surface-soft)', borderColor: 'var(--mt-border)', color: 'var(--mt-muted)' }}
              >
                Excluded from Living Spend &amp; Salary
              </span>
            </div>
            <p className="text-xs" style={{ color: 'var(--mt-muted)' }}>
              Tracks cash moved into SIPs/stocks/IPO allotments vs. payouts withdrawn back to your bank.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs">
            <div>
              <div style={{ color: 'var(--mt-muted)' }}>Put In (Deployed)</div>
              <div className="text-base font-semibold font-mono-num mt-0.5">
                <PrivacyValue amount={insights.investedOut} visible={showReceived} />
              </div>
            </div>
            <div>
              <div style={{ color: 'var(--mt-muted)' }}>Taken Out (Payouts)</div>
              <div className="text-base font-semibold font-mono-num mt-0.5" style={{ color: 'var(--mt-good)' }}>
                <PrivacyValue amount={insights.investmentWithdrawn} visible={showReceived} />
              </div>
            </div>
            <div>
              <div style={{ color: 'var(--mt-muted)' }}>Net in Market</div>
              <div className="text-base font-semibold font-mono-num mt-0.5">
                <PrivacyValue amount={insights.netInvested} visible={showReceived} />
              </div>
            </div>
            {insights.investmentsCategoryId && (
              <button
                type="button"
                onClick={() => navigate(buildTxUrl({ categoryId: insights.investmentsCategoryId! }))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border font-medium cursor-pointer mt-press"
                style={{ backgroundColor: 'var(--mt-surface-soft)', borderColor: 'var(--mt-border)' }}
              >
                <span>View</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </motion.div>
      )}

      {/* TIER 2: Where Money Went (7 cols) + Cumulative Spend Pacing Curve (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.1, ease: EASE_OUT }}
          className="lg:col-span-7 mt-card rounded-2xl p-5 space-y-4"
        >
          <div>
            <h2 className="text-sm font-semibold">Where Your Money Went</h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--mt-muted)' }}>
              Expand any category (like Food) to compare delivery vs. street food vs. dine out.
            </p>
          </div>

          {categories.length === 0 ? (
            <div className="py-12 text-center text-xs" style={{ color: 'var(--mt-muted)' }}>
              No expenses recorded for {selectedMonth}.
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row items-start gap-5">
              <div className="w-40 h-40 mx-auto sm:mx-0 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categories}
                      dataKey="totalAmount"
                      nameKey="categoryName"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={68}
                      paddingAngle={2}
                      animationDuration={650}
                      animationEasing="ease-out"
                      className="cursor-pointer"
                      onClick={(entry) => {
                        if (entry?.subcategories?.length > 0) {
                          setExpandedCat((prev) => (prev === entry.categoryName ? null : entry.categoryName));
                        } else if (entry?.categoryId) {
                          navigate(buildTxUrl({ categoryId: entry.categoryId }));
                        }
                      }}
                    >
                      {categories.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} stroke="none" />
                      ))}
                    </Pie>
                    <RechartsTooltip
                      formatter={(val: number) => [formatINR(val), 'Spent']}
                      contentStyle={{
                        backgroundColor: chartColors.tooltipBg,
                        borderColor: chartColors.tooltipBorder,
                        borderRadius: '10px',
                        boxShadow: 'var(--mt-shadow-float)',
                        fontSize: '12px',
                      }}
                      itemStyle={{ color: chartColors.tooltipText }}
                      labelStyle={{ color: chartColors.axis }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="w-full space-y-2 text-xs">
                {categories.map((cat) => {
                  const hasSubs = cat.subcategories && cat.subcategories.length > 0;
                  const isOpen = expandedCat === cat.categoryName;
                  const delta = cat.deltaVsLastMonth;

                  return (
                    <div
                      key={cat.categoryName}
                      className="rounded-xl border transition-colors overflow-hidden"
                      style={{
                        borderColor: isOpen && hasSubs ? cat.color : 'var(--mt-border)',
                        backgroundColor: isOpen && hasSubs ? 'var(--mt-surface-soft)' : 'var(--mt-surface)',
                      }}
                    >
                      <div
                        onClick={() => {
                          if (hasSubs) {
                            setExpandedCat(isOpen ? null : cat.categoryName);
                          } else if (cat.categoryId) {
                            navigate(buildTxUrl({ categoryId: cat.categoryId }));
                          }
                        }}
                        className="px-3.5 py-2.5 flex items-center justify-between gap-2 cursor-pointer mt-press"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: cat.color }} />
                          <span className="font-semibold text-[13px] truncate">{cat.categoryName}</span>
                          <span style={{ color: 'var(--mt-muted)' }}>
                            {cat.percentage}%
                          </span>
                          {hasSubs && (
                            <span
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[11px]"
                              style={{ borderColor: 'var(--mt-border)', color: 'var(--mt-muted)' }}
                            >
                              <motion.span
                                animate={{ rotate: isOpen ? 180 : 0 }}
                                transition={{ duration: 0.2 }}
                                className="inline-flex"
                              >
                                <ChevronDown className="w-3 h-3" />
                              </motion.span>
                              {cat.subcategories.length}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0 tabular">
                          {delta !== null && delta !== 0 && (
                            <span className="hidden sm:inline" style={{ color: delta > 0 ? 'var(--mt-warn)' : 'var(--mt-good)' }}>
                              {delta > 0 ? '+' : '-'}{formatINR(Math.abs(delta))}
                            </span>
                          )}
                          <span className="font-semibold text-[13px] text-right">
                            {formatINR(cat.totalAmount)}
                          </span>
                        </div>
                      </div>

                      <AnimatePresence initial={false}>
                        {isOpen && hasSubs && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.24, ease: EASE_OUT }}
                            className="overflow-hidden"
                          >
                            <div
                              className="px-3.5 pb-3 pt-2 border-t space-y-2"
                              style={{ borderColor: 'var(--mt-border)' }}
                            >
                              {cat.subcategories.map((sub) => (
                                <motion.button
                                  key={sub.categoryId}
                                  type="button"
                                  whileHover={{ x: 2 }}
                                  whileTap={{ scale: 0.99 }}
                                  onClick={() => navigate(buildTxUrl({ categoryId: sub.categoryId }))}
                                  className="w-full text-left rounded-lg px-3 py-2 border space-y-1.5 cursor-pointer transition-colors"
                                  style={{
                                    backgroundColor: 'var(--mt-surface)',
                                    borderColor: 'var(--mt-border)',
                                  }}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <div>
                                      <span className="font-medium">{sub.categoryName}</span>
                                      <span className="ml-2" style={{ color: 'var(--mt-muted)' }}>
                                        {sub.transactionCount}&times; &middot; avg {formatINR(sub.averageAmount)}
                                      </span>
                                    </div>
                                    <span className="font-semibold tabular shrink-0">
                                      {formatINR(sub.totalAmount)}{' '}
                                      <span style={{ color: 'var(--mt-muted)' }}>({sub.percentageOfParent}%)</span>
                                    </span>
                                  </div>
                                  <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--mt-grid)' }}>
                                    <motion.div
                                      initial={{ width: 0 }}
                                      animate={{ width: `${sub.percentageOfParent}%` }}
                                      transition={{ duration: 0.55, ease: EASE_OUT }}
                                      className="h-full rounded-full"
                                      style={{ backgroundColor: cat.color }}
                                    />
                                  </div>
                                </motion.button>
                              ))}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </motion.div>

        {/* Cumulative Spend Pacing Curve */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.14, ease: EASE_OUT }}
          className="lg:col-span-5 mt-card rounded-2xl p-5 flex flex-col justify-between space-y-4"
        >
          <div>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold">Cumulative Spend Pacing</h2>
                <p className="text-xs mt-0.5" style={{ color: 'var(--mt-muted)' }}>
                  Day-by-day burn vs. previous month (dashed)
                </p>
              </div>
              {pacingDiff !== null && (
                <span
                  className="text-[11px] font-medium px-2 py-0.5 rounded-full shrink-0 tabular"
                  style={{
                    backgroundColor: pacingDiff <= 0 ? 'var(--mt-good-soft)' : 'var(--mt-amber-soft)',
                    color: pacingDiff <= 0 ? 'var(--mt-good)' : 'var(--mt-amber)',
                  }}
                >
                  {pacingDiff <= 0
                    ? `${formatINR(Math.abs(pacingDiff))} slower`
                    : `${formatINR(pacingDiff)} faster`}
                </span>
              )}
            </div>
          </div>

          <div className="h-56">
            {cumulativeSeries.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs" style={{ color: 'var(--mt-muted)' }}>
                Not enough data yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={cumulativeSeries} margin={{ top: 8, right: 6, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="mtCumulFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={chartColors.outflow} stopOpacity={isDark ? 0.25 : 0.14} />
                      <stop offset="95%" stopColor={chartColors.outflow} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
                  <XAxis dataKey="day" stroke={chartColors.axis} fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke={chartColors.axis} fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
                  <RechartsTooltip
                    labelFormatter={(d) => `Day ${d}`}
                    formatter={(val: number, name: string) => [formatINR(val), name]}
                    contentStyle={{
                      backgroundColor: chartColors.tooltipBg,
                      borderColor: chartColors.tooltipBorder,
                      borderRadius: '10px',
                      boxShadow: 'var(--mt-shadow-float)',
                      fontSize: '12px',
                    }}
                    itemStyle={{ color: chartColors.tooltipText }}
                    labelStyle={{ color: chartColors.axis }}
                  />
                  <Line
                    type="monotone"
                    dataKey="previousCumulative"
                    name="Last Month"
                    stroke={chartColors.prevLine}
                    strokeWidth={1.5}
                    strokeDasharray="4 4"
                    dot={false}
                    connectNulls
                  />
                  <Area
                    type="monotone"
                    dataKey="currentCumulative"
                    name="This Month"
                    stroke={chartColors.outflow}
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#mtCumulFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </motion.div>
      </div>

      {/* TIER 3: 6-Month Cashflow Trend (7 cols) + Channels & Top Payees (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.18, ease: EASE_OUT }}
          className="lg:col-span-7 mt-card rounded-2xl p-5 space-y-3"
        >
          <div>
            <h2 className="text-sm font-semibold">
              {showReceived ? '6-Month Income vs. Spending' : '6-Month Spending Trend'}
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--mt-muted)' }}>
              {showReceived ? 'Comparing monthly inflow and personal living spend' : 'Toggle Total Received eye above to compare income'}
            </p>
          </div>

          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
                <XAxis dataKey="month" stroke={chartColors.axis} fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke={chartColors.axis} fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `₹${v / 1000}k`} />
                <RechartsTooltip
                  formatter={(val: number) => formatINR(val)}
                  contentStyle={{
                    backgroundColor: chartColors.tooltipBg,
                    borderColor: chartColors.tooltipBorder,
                    borderRadius: '10px',
                    boxShadow: 'var(--mt-shadow-float)',
                    fontSize: '12px',
                  }}
                  itemStyle={{ color: chartColors.tooltipText }}
                  labelStyle={{ color: chartColors.axis }}
                />
                {showReceived && (
                  <Bar dataKey="received" name="Received" fill={chartColors.inflow} radius={[5, 5, 0, 0]} animationDuration={650} />
                )}
                <Bar dataKey="spent" name="Spent" fill={chartColors.outflow} radius={[5, 5, 0, 0]} animationDuration={650} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* How & Where You Pay */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.21, ease: EASE_OUT }}
          className="lg:col-span-5 mt-card rounded-2xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">How &amp; Where You Pay</h2>
            <div className="flex items-center gap-1 p-0.5 rounded-lg border text-[11px]" style={{ borderColor: 'var(--mt-border)', backgroundColor: 'var(--mt-surface-soft)' }}>
              {([
                { id: 'modes' as const, label: 'Modes' },
                { id: 'accounts' as const, label: 'Accounts' },
                { id: 'payees' as const, label: 'Merchants' },
              ]).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setChannelTab(t.id)}
                  className="px-2 py-1 rounded-md font-medium cursor-pointer transition-colors"
                  style={{
                    backgroundColor: channelTab === t.id ? 'var(--mt-surface)' : 'transparent',
                    color: channelTab === t.id ? 'var(--mt-text)' : 'var(--mt-muted)',
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {channelTab === 'modes' && (
            <div className="space-y-3 text-xs">
              {modeBreakdown.length === 0 ? (
                <div className="py-10 text-center" style={{ color: 'var(--mt-muted)' }}>No data for this month.</div>
              ) : (
                modeBreakdown.map((m) => (
                  <button
                    key={m.paymentMode}
                    type="button"
                    onClick={() => navigate(buildTxUrl({ paymentMode: m.paymentMode }))}
                    className="w-full text-left space-y-1 cursor-pointer group"
                  >
                    <div className="flex justify-between items-baseline">
                      <span>
                        <strong className="font-mono font-medium group-hover:underline">{m.paymentMode}</strong>{' '}
                        <span style={{ color: 'var(--mt-muted)' }}>&middot; {m.transactionCount} txns</span>
                      </span>
                      <span className="tabular font-medium">
                        {formatINR(m.totalAmount)} <span style={{ color: 'var(--mt-muted)' }}>({m.percentage}%)</span>
                      </span>
                    </div>
                    <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--mt-grid)' }}>
                      <div className="h-full rounded-full" style={{ width: `${m.percentage}%`, backgroundColor: 'var(--mt-accent)' }} />
                    </div>
                  </button>
                ))
              )}
            </div>
          )}

          {channelTab === 'accounts' && (
            <div className="space-y-2.5 text-xs">
              {accountBreakdown.length === 0 ? (
                <div className="py-10 text-center" style={{ color: 'var(--mt-muted)' }}>No data for this month.</div>
              ) : (
                accountBreakdown.map((a) => (
                  <div
                    key={a.accountId}
                    className="rounded-xl border px-3.5 py-2.5 flex items-center justify-between"
                    style={{ backgroundColor: 'var(--mt-surface-soft)', borderColor: 'var(--mt-border)' }}
                  >
                    <div>
                      <div className="font-medium">{a.accountName}</div>
                      <div style={{ color: 'var(--mt-muted)' }}>
                        {a.bankName} &middot; {a.transactionCount} debits
                      </div>
                    </div>
                    <div className="font-semibold font-mono-num">{formatINR(a.totalSpent)}</div>
                  </div>
                ))
              )}
            </div>
          )}

          {channelTab === 'payees' && (
            <div className="space-y-2 text-xs">
              {topPayees.length === 0 ? (
                <div className="py-10 text-center" style={{ color: 'var(--mt-muted)' }}>No payees for this month.</div>
              ) : (
                topPayees.map((p) => (
                  <button
                    key={p.payeeName}
                    type="button"
                    onClick={() => navigate(buildTxUrl({ search: p.payeeName }))}
                    className="w-full rounded-xl border px-3.5 py-2 flex items-center justify-between text-left cursor-pointer hover:bg-[var(--mt-surface-hover)] transition-colors"
                    style={{ backgroundColor: 'var(--mt-surface-soft)', borderColor: 'var(--mt-border)' }}
                  >
                    <div className="min-w-0 pr-2">
                      <div className="font-medium truncate">{p.payeeName}</div>
                      <div style={{ color: 'var(--mt-muted)' }}>{p.transactionCount} payment{p.transactionCount === 1 ? '' : 's'}</div>
                    </div>
                    <div className="font-semibold font-mono-num shrink-0">{formatINR(p.totalAmount)}</div>
                  </button>
                ))
              )}
            </div>
          )}
        </motion.div>
      </div>

      {/* TIER 4: Behavioral Habits (No-Spend Calendar, Typical Week, Leak Detector) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.24, ease: EASE_OUT }}
          className="mt-card rounded-2xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold">Daily Spend &amp; No-Spend Habit Tracker</h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--mt-muted)' }}>
                {hoverDay
                  ? `Day ${hoverDay.day}: ${hoverDay.amount === 0 ? '₹0 spent — Zero-Spend Day!' : `${formatINR(hoverDay.amount)} across ${hoverDay.count} txn${hoverDay.count === 1 ? '' : 's'}`}`
                  : 'Green tiles = ₹0 spent. Hover any day to inspect.'}
              </p>
            </div>
            {insights && (
              <span
                className="text-xs px-2.5 py-0.5 rounded-full font-medium shrink-0"
                style={{ backgroundColor: 'var(--mt-good-soft)', color: 'var(--mt-good)' }}
              >
                {insights.zeroSpendDaysCount} Free Days
              </span>
            )}
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-[11px]">
            {calendarDays.map((d) => {
              const covered = d.hasCoverage !== false;
              let bg = 'var(--mt-cal-low)';
              let border = 'transparent';
              let fg = 'var(--mt-text)';
              if (!covered) {
                bg = 'transparent';
                border = 'var(--mt-border)';
                fg = 'var(--mt-muted)';
              } else if (d.amount === 0) {
                bg = 'var(--mt-cal-zero)';
                border = 'var(--mt-cal-zero-border)';
                fg = 'var(--mt-good)';
              } else if (d.amount >= 1000) {
                bg = 'var(--mt-cal-high)';
                fg = 'var(--mt-cal-high-fg)';
              } else if (d.amount >= 500) {
                bg = 'var(--mt-cal-mid)';
                fg = '#FFFFFF';
              }

              return (
                <motion.div
                  key={d.day}
                  whileHover={covered ? { y: -2, scale: 1.06 } : undefined}
                  transition={{ type: 'spring', stiffness: 450, damping: 24 }}
                  onMouseEnter={() =>
                    covered && setHoverDay({ day: d.day, amount: d.amount, count: d.transactionCount })
                  }
                  onMouseLeave={() => setHoverDay(null)}
                  className={`rounded-lg py-1.5 px-1 text-center border tabular cursor-default ${covered ? '' : 'opacity-40'}`}
                  style={{ backgroundColor: bg, borderColor: border, color: fg }}
                >
                  <div className="font-medium">{d.day}</div>
                  <div className="truncate opacity-85">
                    {!covered ? '—' : d.amount === 0 ? '₹0' : `₹${Math.round(d.amount)}`}
                  </div>
                </motion.div>
              );
            })}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.27, ease: EASE_OUT }}
          className="mt-card rounded-2xl p-5 space-y-3"
        >
          <div>
            <h2 className="text-sm font-semibold">Your Typical Week (Average per Day)</h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--mt-muted)' }}>
              {insights
                ? `Weekdays avg ${formatINR(insights.weekdayAvgDaily)} vs. Weekends avg ${formatINR(insights.weekendAvgDaily)}`
                : 'Compare workday vs. weekend spending'}
            </p>
          </div>

          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weekdayStats}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
                <XAxis dataKey="dayLabel" stroke={chartColors.axis} fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke={chartColors.axis} fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `₹${v}`} />
                <RechartsTooltip
                  formatter={(val: number) => [formatINR(val), 'Avg / Day']}
                  contentStyle={{
                    backgroundColor: chartColors.tooltipBg,
                    borderColor: chartColors.tooltipBorder,
                    borderRadius: '10px',
                    boxShadow: 'var(--mt-shadow-float)',
                    fontSize: '12px',
                  }}
                  itemStyle={{ color: chartColors.tooltipText }}
                  labelStyle={{ color: chartColors.axis }}
                />
                <Bar dataKey="averageAmount" radius={[5, 5, 0, 0]} animationDuration={650} animationEasing="ease-out">
                  {weekdayStats.map((entry, idx) => (
                    <Cell key={idx} fill={entry.weekend ? chartColors.weekend : chartColors.weekday} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </motion.div>
      </div>

      {/* Small-Leak Detector + Repeat Habits */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.3, ease: EASE_OUT }}
        className="mt-card rounded-2xl p-5 grid grid-cols-1 lg:grid-cols-2 gap-6"
      >
        <div className="space-y-4">
          <div>
            <h2 className="text-sm font-semibold">Small-Leak Detector (By Ticket Size)</h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--mt-muted)' }}>
              Spot whether money leaves in big bills or frequent small UPI taps.
            </p>
          </div>

          <div className="space-y-3 text-xs">
            {ticketTiers.map((tier) => (
              <div key={tier.label} className="space-y-1">
                <div className="flex justify-between items-baseline">
                  <span>
                    <strong className="font-medium">{tier.label}</strong>{' '}
                    <span style={{ color: 'var(--mt-muted)' }}>&middot; {tier.count} txns</span>
                  </span>
                  <span className="tabular font-medium">
                    {formatINR(tier.totalAmount)}{' '}
                    <span style={{ color: 'var(--mt-muted)' }}>({tier.percentage}%)</span>
                  </span>
                </div>
                <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--mt-grid)' }}>
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${tier.percentage}%` }}
                    transition={{ duration: 0.6, ease: EASE_OUT }}
                    className="h-full rounded-full"
                    style={{ backgroundColor: 'var(--mt-accent)' }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-sm font-semibold">Repeat Habits (3+ times this month)</span>
            <span style={{ color: 'var(--mt-muted)' }}>Click to inspect</span>
          </div>
          {repeatHabits.length === 0 ? (
            <div className="py-10 text-center text-xs" style={{ color: 'var(--mt-muted)' }}>
              No repeat payees (3+ transactions) this month.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {repeatHabits.map((h) => (
                <motion.button
                  key={h.payeeName}
                  type="button"
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => navigate(buildTxUrl({ search: h.payeeName }))}
                  className="rounded-xl border px-3 py-2.5 flex items-center justify-between text-left cursor-pointer transition-colors"
                  style={{ backgroundColor: 'var(--mt-surface-soft)', borderColor: 'var(--mt-border)' }}
                >
                  <div className="min-w-0 pr-2">
                    <div className="font-medium truncate">{h.payeeName}</div>
                    <div style={{ color: 'var(--mt-muted)' }}>
                      {h.count}&times; &middot; avg {formatINR(h.averageAmount)}
                    </div>
                  </div>
                  <div className="font-semibold tabular shrink-0">{formatINR(h.totalAmount)}</div>
                </motion.button>
              ))}
            </div>
          )}
        </div>
      </motion.div>
    </PageTransition>
  );
};
