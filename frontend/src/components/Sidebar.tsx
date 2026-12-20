import React, { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'motion/react';
import {
  LayoutDashboard, ReceiptText, UploadCloud, Sparkles, Landmark, Sun, Moon, Database
} from 'lucide-react';
import { apiFetch, isDemoModeEnabled, setDemoModeEnabled } from '../api/client';
import { useTheme } from '../context/ThemeContext';

const NAV_ITEMS = [
  { label: 'Overview', to: '/', icon: LayoutDashboard },
  { label: 'Ledger', to: '/transactions', icon: ReceiptText },
  { label: 'Needs Review', to: '/rules', icon: Sparkles, showQueueBadge: true },
  { label: 'Import ICICI', to: '/import', icon: UploadCloud },
  { label: 'Accounts', to: '/accounts', icon: Landmark },
];

export const Sidebar: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [demoMode, setDemoMode] = useState(isDemoModeEnabled);

  const toggleDemoMode = () => {
    const next = !demoMode;
    setDemoModeEnabled(next);
    setDemoMode(next);
    queryClient.invalidateQueries();
  };

  const { data: queue = [] } = useQuery({
    queryKey: ['labeling-queue'],
    queryFn: () => apiFetch<unknown[]>('/labeling-queue'),
  });

  return (
    <>
      {/* Desktop Left Rail */}
      <aside
        className="hidden md:flex md:w-56 shrink-0 flex-col justify-between border-r min-h-screen sticky top-0 h-screen p-4"
        style={{
          backgroundColor: 'var(--mt-sidebar)',
          borderColor: 'var(--mt-border)',
        }}
      >
        <div className="space-y-6">
          {/* Brand Header */}
          <div className="flex items-center justify-between px-2 pt-1">
            <div className="flex items-center gap-2.5">
              <span className="relative flex h-2.5 w-2.5">
                <span
                  className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-40"
                  style={{ backgroundColor: 'var(--mt-good)' }}
                />
                <span
                  className="relative inline-flex rounded-full h-2.5 w-2.5"
                  style={{ backgroundColor: 'var(--mt-good)' }}
                />
              </span>
              <span className="font-heading font-semibold text-base tracking-tight" style={{ color: 'var(--mt-text)' }}>
                MoneyTrail
              </span>
            </div>
            <span
              className="text-[11px] font-medium px-1.5 py-0.5 rounded border"
              style={{
                backgroundColor: 'var(--mt-surface)',
                borderColor: 'var(--mt-border)',
                color: 'var(--mt-muted)',
              }}
            >
              ICICI
            </span>
          </div>

          <nav className="space-y-1">
            {NAV_ITEMS.map(({ label, to, icon: Icon, showQueueBadge }) => {
              const isActive = to === '/' ? location.pathname === '/' : location.pathname.startsWith(to);
              return (
                <NavLink
                  key={to}
                  to={to}
                  end={to === '/'}
                  className="relative flex items-center justify-between px-2.5 py-2 rounded-lg text-[13px] font-medium mt-press"
                  style={{
                    color: isActive ? 'var(--mt-text)' : 'var(--mt-muted)',
                  }}
                >
                  {isActive && (
                    <motion.span
                      layoutId="sidebar-active-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-lg border"
                      style={{
                        backgroundColor: 'var(--mt-surface)',
                        borderColor: 'var(--mt-border)',
                        boxShadow: 'var(--mt-shadow-card)',
                      }}
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{label}</span>
                  </span>
                  {showQueueBadge && queue.length > 0 && (
                    <span
                      className="relative z-10 px-1.5 py-0.5 rounded-full text-[11px] font-semibold tabular"
                      style={{
                        backgroundColor: 'var(--mt-good-soft)',
                        color: 'var(--mt-good)',
                      }}
                    >
                      {queue.length}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* Footer: Theme Switcher & Demo/Live Toggle */}
        <div className="space-y-2 pt-4 border-t" style={{ borderColor: 'var(--mt-border)' }}>
          <button
            type="button"
            onClick={toggleDemoMode}
            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[11px] font-medium border cursor-pointer mt-press"
            style={{
              backgroundColor: demoMode ? 'var(--mt-amber-soft)' : 'var(--mt-good-soft)',
              borderColor: 'var(--mt-border)',
              color: demoMode ? 'var(--mt-amber)' : 'var(--mt-good)',
            }}
            title="Switch between frontend test data and live PostgreSQL backend"
          >
            <span className="flex items-center gap-1.5">
              <Database className="w-3 h-3" />
              <span>{demoMode ? 'Demo Data (Mock)' : 'Live Backend'}</span>
            </span>
            <span>{demoMode ? 'ON' : 'OFF'}</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium border cursor-pointer mt-press"
            style={{
              backgroundColor: 'var(--mt-surface)',
              borderColor: 'var(--mt-border)',
              color: 'var(--mt-text)',
              boxShadow: 'var(--mt-shadow-card)',
            }}
          >
            <span className="flex items-center gap-2">
              <motion.span
                key={theme}
                initial={{ rotate: -35, opacity: 0 }}
                animate={{ rotate: 0, opacity: 1 }}
                transition={{ duration: 0.22 }}
                className="inline-flex"
              >
                {theme === 'light' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              </motion.span>
              <span>{theme === 'light' ? 'Paper & Ink' : 'Quiet Obsidian'}</span>
            </span>
            <span className="text-[11px]" style={{ color: 'var(--mt-muted)' }}>
              {theme === 'light' ? 'Light' : 'Dark'}
            </span>
          </button>

          <div className="px-2 text-[11px]" style={{ color: 'var(--mt-muted)' }}>
            100% Local PostgreSQL
          </div>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header
        className="md:hidden flex items-center justify-between px-4 py-3 border-b sticky top-0 z-40 backdrop-blur-md"
        style={{
          backgroundColor: 'var(--mt-sidebar)',
          borderColor: 'var(--mt-border)',
        }}
      >
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: 'var(--mt-good)' }} />
          <span className="font-heading font-semibold text-base" style={{ color: 'var(--mt-text)' }}>
            MoneyTrail
          </span>
        </div>
        <button
          type="button"
          onClick={toggleTheme}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs border cursor-pointer mt-press"
          style={{
            backgroundColor: 'var(--mt-surface)',
            borderColor: 'var(--mt-border)',
            color: 'var(--mt-text)',
          }}
        >
          {theme === 'light' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          <span>{theme === 'light' ? 'Light' : 'Dark'}</span>
        </button>
      </header>

      {/* Mobile Bottom Nav */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t grid grid-cols-5 py-1.5 backdrop-blur-md"
        style={{
          backgroundColor: 'var(--mt-surface)',
          borderColor: 'var(--mt-border)',
        }}
      >
        {NAV_ITEMS.map(({ label, to, icon: Icon, showQueueBadge }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className="flex flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-medium relative"
            style={({ isActive }) => ({
              color: isActive ? 'var(--mt-text)' : 'var(--mt-muted)',
            })}
          >
            <Icon className="w-4 h-4" />
            <span className="truncate max-w-[60px]">{label}</span>
            {showQueueBadge && queue.length > 0 && (
              <span
                className="absolute top-0.5 right-3 w-2 h-2 rounded-full"
                style={{ backgroundColor: 'var(--mt-good)' }}
              />
            )}
          </NavLink>
        ))}
      </nav>
    </>
  );
};
