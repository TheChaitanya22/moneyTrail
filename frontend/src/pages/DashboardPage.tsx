import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Eye, EyeOff, ChevronDown, ChevronRight } from 'lucide-react';
import {
  PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip,
  BarChart, Bar, XAxis, YAxis, CartesianGrid
} from 'recharts';
import { apiFetch } from '../api/client';
import { useTheme } from '../context/ThemeContext';
import { Account, PersonalInsights } from '../types';
import { formatINR } from '../utils/formatters';

interface SummaryData {
  month: string;
  totalSpent: number;
  totalReceived: number;
  netSavings: number;
  totalTransactions: number;
}

interface MonthlyTrend {
  month: string;
  spent: number;
  received: number;
  netSavings: number;
}

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { theme } = useTheme();
  const currentMonthFallback = new Date().toISOString().slice(0, 7);

  const [selectedMonth, setSelectedMonth] = useState(currentMonthFallback);
  const [monthInitialized, setMonthInitialized] = useState(false);
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [excludeTransfers, setExcludeTransfers] = useState(true);
  const [expandedCat, setExpandedCat] = useState<string | null>('Food');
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
      ...extra,
    });
    if (selectedAccountId) p.set('accountId', selectedAccountId);
    return p.toString();
  };

  const { data: summary } = useQuery({
    queryKey: ['dashboard', 'summary', selectedMonth, selectedAccountId, excludeTransfers],
    queryFn: () => apiFetch<SummaryData>(`/dashboard/summary?${buildParams()}`),
  });

  const { data: insights } = useQuery({
    queryKey: ['dashboard', 'insights', selectedMonth, selectedAccountId, excludeTransfers],
    queryFn: () => apiFetch<PersonalInsights>(`/dashboard/insights?${buildParams()}`),
  });

  const { data: trendData = [] } = useQuery({
    queryKey: ['dashboard', 'trend', selectedAccountId, excludeTransfers],
    queryFn: () => {
      const p = new URLSearchParams({ months: '6', excludeTransfers: String(excludeTransfers) });
      if (selectedAccountId) p.set('accountId', selectedAccountId);
      return apiFetch<MonthlyTrend[]>(`/dashboard/monthly-trend?${p.toString()}`);
    },
  });

  const isDark = theme === 'dark';
  const chartColors = {
    grid: isDark ? 'rgba(255,255,255,0.06)' : '#EFECE6',
    axis: isDark ? '#8B909A' : '#6E6D68',
    tooltipBg: isDark ? '#14161A' : '#FFFFFF',
    tooltipBorder: isDark ? 'rgba(255,255,255,0.12)' : '#E6E3DC',
    tooltipText: isDark ? '#F4F4F5' : '#18181B',
    outflow: isDark ? '#E4E4E7' : '#18181B',
    inflow: isDark ? '#34D399' : '#166534',
    weekend: isDark ? '#F59E0B' : '#B45309',
    weekday: isDark ? '#272A30' : '#D6D3CB',
  };

  const categories = insights?.categoryBreakdown || [];
  const calendarDays = insights?.calendarDays || [];
  const weekdayStats = insights?.weekdayStats || [];
  const ticketTiers = insights?.ticketTiers || [];
  const repeatHabits = insights?.repeatHabits || [];

  const weekendRatio =
    insights && insights.weekdayAvgDaily > 0
      ? (insights.weekendAvgDaily / insights.weekdayAvgDaily).toFixed(1)
      : null;

  return (
    <div className="space-y-6">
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

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <label
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg border cursor-pointer select-none"
            style={{ backgroundColor: 'var(--mt-surface)', borderColor: 'var(--mt-border)' }}
          >
            <input
              type="checkbox"
              checked={excludeTransfers}
              onChange={(e) => setExcludeTransfers(e.target.checked)}
              className="accent-current"
            />
            <span>Exclude Self-Transfers</span>
          </label>

          <select
            value={selectedAccountId}
            onChange={(e) => setSelectedAccountId(e.target.value)}
            className="px-3 py-1.5 rounded-lg border text-xs focus:outline-none"
            style={{
              backgroundColor: 'var(--mt-surface)',
              borderColor: 'var(--mt-border)',
              color: 'var(--mt-text)',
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
            }}
          />
        </div>
      </div>

      {/* Unified 3-Column KPI Strip */}
      <div
        className="grid grid-cols-1 md:grid-cols-3 rounded-xl border divide-y md:divide-y-0 md:divide-x overflow-hidden"
        style={{
          backgroundColor: 'var(--mt-surface)',
          borderColor: 'var(--mt-border)',
        }}
      >
        <div className="p-5" style={{ borderColor: 'var(--mt-border)' }}>
          <div className="text-xs" style={{ color: 'var(--mt-muted)' }}>Total Spent</div>
          <div className="text-2xl font-semibold font-mono-num tracking-tight mt-1">
            {formatINR(summary?.totalSpent || 0)}
          </div>
          <div className="text-xs mt-1" style={{ color: 'var(--mt-muted)' }}>
            {insights ? `~${formatINR(insights.dailyAverage)}/day across ${insights.activeDaysCount} days` : 'Debited this month'}
          </div>
        </div>

        <div className="p-5" style={{ borderColor: 'var(--mt-border)' }}>
          <div className="flex items-center justify-between">
            <span className="text-xs" style={{ color: 'var(--mt-muted)' }}>Total Received</span>
            <button
              type="button"
              onClick={() => setShowReceived((p) => !p)}
              className="p-1 rounded cursor-pointer"
              style={{ color: 'var(--mt-muted)' }}
              title={showReceived ? 'Hide amount' : 'Reveal amount'}
            >
              {showReceived ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>
          <div
            className="text-2xl font-semibold font-mono-num tracking-tight mt-1"
            style={{ color: 'var(--mt-good)' }}
          >
            {showReceived ? formatINR(summary?.totalReceived || 0) : '₹ ••••••'}
          </div>
          <div className="text-xs mt-1" style={{ color: 'var(--mt-muted)' }}>
            {showReceived ? 'Credited this month' : 'Hidden for privacy'}
          </div>
        </div>

        <div className="p-5" style={{ borderColor: 'var(--mt-border)' }}>
          <div className="flex items-center justify-between">
            <span className="text-xs" style={{ color: 'var(--mt-muted)' }}>Net Cashflow</span>
            <button
              type="button"
              onClick={() => setShowNetSavings((p) => !p)}
              className="p-1 rounded cursor-pointer"
              style={{ color: 'var(--mt-muted)' }}
              title={showNetSavings ? 'Hide amount' : 'Reveal amount'}
            >
              {showNetSavings ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>
          <div className="text-2xl font-semibold font-mono-num tracking-tight mt-1">
            {showNetSavings ? formatINR(summary?.netSavings || 0) : '₹ ••••••'}
          </div>
          <div className="text-xs mt-1" style={{ color: 'var(--mt-muted)' }}>
            {showNetSavings ? 'Income minus spending' : 'Hidden for privacy'}
          </div>
        </div>
      </div>

      {/* Personal Narrative + 3 Everyday Takeaways */}
      {insights && insights.totalSpent > 0 && (
        <div
          className="rounded-xl border p-5 space-y-3"
          style={{ backgroundColor: 'var(--mt-surface)', borderColor: 'var(--mt-border)' }}
        >
          <p className="text-sm leading-relaxed">
            You spent <strong className="tabular">{formatINR(insights.totalSpent)}</strong> in {selectedMonth}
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
              className="rounded-lg border px-3.5 py-2.5"
              style={{ backgroundColor: 'var(--mt-surface-soft)', borderColor: 'var(--mt-border)' }}
            >
              <span className="font-medium">Small UPI taps:</span>{' '}
              <span style={{ color: 'var(--mt-muted)' }}>
                {insights.microSpendCount} payments under ₹200 totaled{' '}
              </span>
              <strong className="tabular">{formatINR(insights.microSpendTotal)}</strong>
            </div>

            <div
              className="rounded-lg border px-3.5 py-2.5"
              style={{ backgroundColor: 'var(--mt-surface-soft)', borderColor: 'var(--mt-border)' }}
            >
              <span className="font-medium">No-Spend Days:</span>{' '}
              <strong style={{ color: 'var(--mt-good)' }}>{insights.zeroSpendDaysCount} free days</strong>{' '}
              <span style={{ color: 'var(--mt-muted)' }}>
                (best streak: {insights.bestZeroSpendStreak} day{insights.bestZeroSpendStreak === 1 ? '' : 's'})
              </span>
            </div>

            <div
              className="rounded-lg border px-3.5 py-2.5"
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
        </div>
      )}

      {/* Expandable Category & Subcategory Breakdown */}
      <div
        className="rounded-xl border p-5 space-y-4"
        style={{ backgroundColor: 'var(--mt-surface)', borderColor: 'var(--mt-border)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold">Where Your Money Went</h2>
            <p className="text-xs" style={{ color: 'var(--mt-muted)' }}>
              Click any category with subcategories (like Food) to compare delivery vs. street food vs. dine out.
            </p>
          </div>
        </div>

        {categories.length === 0 ? (
          <div className="py-12 text-center text-xs" style={{ color: 'var(--mt-muted)' }}>
            No expenses recorded for {selectedMonth}.
          </div>
        ) : (
          <div className="flex flex-col lg:flex-row items-start gap-6">
            <div className="w-44 h-44 mx-auto lg:mx-0 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categories}
                    dataKey="totalAmount"
                    nameKey="categoryName"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={72}
                    paddingAngle={2}
                    className="cursor-pointer"
                    onClick={(entry) => {
                      if (entry?.subcategories?.length > 0) {
                        setExpandedCat((prev) => (prev === entry.categoryName ? null : entry.categoryName));
                      } else if (entry?.categoryId) {
                        navigate(`/transactions?categoryId=${entry.categoryId}`);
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
                      borderRadius: '8px',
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
                    className="rounded-lg border transition-colors"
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
                          navigate(`/transactions?categoryId=${cat.categoryId}`);
                        }
                      }}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: cat.color }}
                        />
                        <span className="font-semibold text-[13px] truncate">{cat.categoryName}</span>
                        <span style={{ color: 'var(--mt-muted)' }}>
                          {cat.transactionCount} txn{cat.transactionCount === 1 ? '' : 's'}
                        </span>
                        {hasSubs && (
                          <span
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[11px]"
                            style={{ borderColor: 'var(--mt-border)', color: 'var(--mt-muted)' }}
                          >
                            {isOpen ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                            {cat.subcategories.length}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3 shrink-0 tabular">
                        {delta !== null && delta !== 0 && (
                          <span style={{ color: delta > 0 ? 'var(--mt-warn)' : 'var(--mt-good)' }}>
                            {delta > 0 ? '+' : '-'}{formatINR(Math.abs(delta))}
                          </span>
                        )}
                        <span className="font-semibold text-[13px] w-20 text-right">
                          {formatINR(cat.totalAmount)}
                        </span>
                      </div>
                    </div>

                    {isOpen && hasSubs && (
                      <div
                        className="px-3.5 pb-3 pt-2 border-t space-y-2"
                        style={{ borderColor: 'var(--mt-border)' }}
                      >
                        {cat.subcategories.map((sub) => (
                          <button
                            key={sub.categoryId}
                            type="button"
                            onClick={() => navigate(`/transactions?categoryId=${sub.categoryId}`)}
                            className="w-full text-left rounded-md px-3 py-2 border space-y-1.5 cursor-pointer transition-colors"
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
                            <div
                              className="h-1.5 rounded-full overflow-hidden"
                              style={{ backgroundColor: 'var(--mt-grid)' }}
                            >
                              <div
                                className="h-full rounded-full"
                                style={{ width: `${sub.percentageOfParent}%`, backgroundColor: cat.color }}
                              />
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Row 2: Daily No-Spend Habit Tracker & Typical Week */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* No-Spend Habit Calendar */}
        <div
          className="rounded-xl border p-5 space-y-4"
          style={{ backgroundColor: 'var(--mt-surface)', borderColor: 'var(--mt-border)' }}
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
                className="text-xs px-2 py-0.5 rounded-md font-medium shrink-0"
                style={{ backgroundColor: 'var(--mt-good-soft)', color: 'var(--mt-good)' }}
              >
                {insights.zeroSpendDaysCount} Free Days
              </span>
            )}
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-[11px]">
            {calendarDays.map((d) => {
              let bg = 'var(--mt-cal-low)';
              let border = 'transparent';
              let fg = 'var(--mt-text)';
              if (d.amount === 0) {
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
                <div
                  key={d.day}
                  onMouseEnter={() => setHoverDay({ day: d.day, amount: d.amount, count: d.transactionCount })}
                  onMouseLeave={() => setHoverDay(null)}
                  className="rounded-md py-1.5 px-1 text-center border tabular cursor-default transition-transform hover:scale-105"
                  style={{ backgroundColor: bg, borderColor: border, color: fg }}
                >
                  <div className="font-medium">{d.day}</div>
                  <div className="truncate opacity-85">
                    {d.amount === 0 ? '₹0' : `₹${Math.round(d.amount)}`}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Typical Week (Avg per day) */}
        <div
          className="rounded-xl border p-5 space-y-3"
          style={{ backgroundColor: 'var(--mt-surface)', borderColor: 'var(--mt-border)' }}
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold">Your Typical Week (Average per Day)</h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--mt-muted)' }}>
                {insights
                  ? `Weekdays avg ${formatINR(insights.weekdayAvgDaily)} vs. Weekends avg ${formatINR(insights.weekendAvgDaily)}`
                  : 'Compare workday vs. weekend spending'}
              </p>
            </div>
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
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                  itemStyle={{ color: chartColors.tooltipText }}
                  labelStyle={{ color: chartColors.axis }}
                />
                <Bar dataKey="averageAmount" radius={[4, 4, 0, 0]}>
                  {weekdayStats.map((entry, idx) => (
                    <Cell key={idx} fill={entry.weekend ? chartColors.weekend : chartColors.weekday} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 3: Small-Leak Detector + Repeat Habits & 6-Month Trend */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Small-Leak Detector & Repeat Habits */}
        <div
          className="rounded-xl border p-5 space-y-5"
          style={{ backgroundColor: 'var(--mt-surface)', borderColor: 'var(--mt-border)' }}
        >
          <div>
            <h2 className="text-sm font-semibold">Small-Leak Detector (By Ticket Size)</h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--mt-muted)' }}>
              Spot whether your money leaves in big bills or frequent small UPI taps.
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
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${tier.percentage}%`, backgroundColor: 'var(--mt-accent)' }}
                  />
                </div>
              </div>
            ))}
          </div>

          {repeatHabits.length > 0 && (
            <div className="pt-3 border-t space-y-2.5" style={{ borderColor: 'var(--mt-border)' }}>
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold">Repeat Habits (3+ times this month)</span>
                <span style={{ color: 'var(--mt-muted)' }}>Click to view</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {repeatHabits.map((h) => (
                  <button
                    key={h.payeeName}
                    type="button"
                    onClick={() => navigate(`/transactions?search=${encodeURIComponent(h.payeeName)}`)}
                    className="rounded-lg border px-3 py-2 flex items-center justify-between text-left cursor-pointer transition-colors"
                    style={{ backgroundColor: 'var(--mt-surface-soft)', borderColor: 'var(--mt-border)' }}
                  >
                    <div className="min-w-0 pr-2">
                      <div className="font-medium truncate">{h.payeeName}</div>
                      <div style={{ color: 'var(--mt-muted)' }}>
                        {h.count}&times; &middot; avg {formatINR(h.averageAmount)}
                      </div>
                    </div>
                    <div className="font-semibold tabular shrink-0">{formatINR(h.totalAmount)}</div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 6-Month Cashflow Trend */}
        <div
          className="rounded-xl border p-5 space-y-3"
          style={{ backgroundColor: 'var(--mt-surface)', borderColor: 'var(--mt-border)' }}
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold">
                {showReceived ? '6-Month Income vs. Spending' : '6-Month Spending Trend'}
              </h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--mt-muted)' }}>
                {showReceived ? 'Comparing monthly inflow and outflow' : 'Toggle Total Received eye above to compare income'}
              </p>
            </div>
          </div>

          <div className="h-64">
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
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                  itemStyle={{ color: chartColors.tooltipText }}
                  labelStyle={{ color: chartColors.axis }}
                />
                {showReceived && (
                  <Bar dataKey="received" name="Received" fill={chartColors.inflow} radius={[4, 4, 0, 0]} />
                )}
                <Bar dataKey="spent" name="Spent" fill={chartColors.outflow} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
