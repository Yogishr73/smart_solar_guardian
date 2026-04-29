'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bell,
  Settings,
  Sun,
  Moon,
  Menu,
  X,
  Wifi,
  WifiOff,
  ChevronDown,
  Zap,
} from 'lucide-react';
import { useTheme } from 'next-themes';
import { clsx } from 'clsx';

/* ── Types ────────────────────────────────────────────────── */
interface NavbarProps {
  onMobileMenuToggle?: () => void;
  isMobileMenuOpen?: boolean;
}

interface Alert {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  message: string;
  timestamp: string;
}

/* ── Mock live stats (replace with real hooks later) ───────── */
const MOCK_ALERTS: Alert[] = [
  { id: '1', severity: 'critical', message: 'Panel 07 — Output below 40%', timestamp: '2 min ago' },
  { id: '2', severity: 'warning',  message: 'Inverter 2 — Temperature 72 °C', timestamp: '8 min ago' },
  { id: '3', severity: 'info',     message: 'Scheduled maintenance in 3 days', timestamp: '1 hr ago' },
];

/* ── Sub-components ──────────────────────────────────────── */
function LiveIndicator({ isOnline }: { isOnline: boolean }) {
  return (
    <div className="flex items-center gap-1.5 font-mono text-2xs tracking-widest uppercase">
      {isOnline ? (
        <>
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-energy-400 opacity-60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-energy-500" />
          </span>
          <span className="text-energy-400 hidden sm:inline">Live</span>
        </>
      ) : (
        <>
          <WifiOff className="h-3.5 w-3.5 text-fault-400" />
          <span className="text-fault-400 hidden sm:inline">Offline</span>
        </>
      )}
    </div>
  );
}

function ThemeToggle() {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  if (!mounted) return <div className="h-8 w-8" />;

  const isDark = resolvedTheme === 'dark';

  return (
    <button
      id="theme-toggle"
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      className="btn btn--ghost btn--icon relative overflow-hidden"
    >
      <motion.div
        key={isDark ? 'moon' : 'sun'}
        initial={{ rotate: -30, opacity: 0, scale: 0.7 }}
        animate={{ rotate: 0,   opacity: 1, scale: 1 }}
        exit={{    rotate:  30, opacity: 0, scale: 0.7 }}
        transition={{ duration: 0.2 }}
      >
        {isDark
          ? <Sun  className="h-4 w-4 text-solar-400" />
          : <Moon className="h-4 w-4 text-slate-400" />
        }
      </motion.div>
    </button>
  );
}

function AlertBell({ alerts }: { alerts: Alert[] }) {
  const [open, setOpen] = useState(false);
  const unread = alerts.length;

  const severityColor: Record<Alert['severity'], string> = {
    critical: 'text-fault-400 border-fault/40 bg-fault/10',
    warning:  'text-warn-400 border-warn/30 bg-warn/10',
    info:     'text-solar-400 border-solar/30 bg-solar/10',
  };

  return (
    <div className="relative">
      <button
        id="alert-bell-button"
        aria-label={`${unread} unread alerts`}
        onClick={() => setOpen((v) => !v)}
        className="btn btn--ghost btn--icon relative"
      >
        <Bell className="h-4 w-4" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-fault-500 font-mono text-2xs font-bold text-white leading-none">
            {unread}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <>
            {/* Backdrop */}
            <div
              className="fixed inset-0 z-40"
              onClick={() => setOpen(false)}
            />
            {/* Dropdown */}
            <motion.div
              id="alert-dropdown"
              initial={{ opacity: 0, y: -8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0,  scale: 1 }}
              exit={{    opacity: 0, y: -8, scale: 0.96 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              className="absolute right-0 top-10 z-50 w-80 rounded-xl border border-[var(--border-default)] bg-[var(--surface-2)] shadow-[0_16px_48px_rgba(0,0,0,0.7)] overflow-hidden"
            >
              {/* Header */}
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
                <span className="font-display text-xs font-semibold tracking-widest uppercase text-[var(--text-primary)]">
                  Alerts
                </span>
                <span className="badge badge--fault">{unread} Active</span>
              </div>

              {/* Alert list */}
              <ul className="divide-y divide-[var(--border-subtle)]">
                {alerts.map((a) => (
                  <li key={a.id} className={clsx('alert-item mx-2 my-1', {
                    'alert-item--critical': a.severity === 'critical',
                    'alert-item--warning':  a.severity === 'warning',
                    'alert-item--info':     a.severity === 'info',
                  })}>
                    <div className="flex-1 min-w-0">
                      <p className={clsx('text-xs font-medium leading-snug truncate', severityColor[a.severity].split(' ')[0])}>
                        {a.message}
                      </p>
                      <span className="font-mono text-2xs text-[var(--text-muted)]">{a.timestamp}</span>
                    </div>
                  </li>
                ))}
              </ul>

              {/* Footer */}
              <div className="border-t border-[var(--border-subtle)] px-4 py-2.5">
                <Link
                  href="/admin"
                  onClick={() => setOpen(false)}
                  className="text-xs text-[var(--text-solar)] hover:text-solar-300 transition-colors font-medium"
                >
                  View all alerts →
                </Link>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ── Main Navbar ─────────────────────────────────────────── */
export function Navbar({ onMobileMenuToggle, isMobileMenuOpen }: NavbarProps) {
  const pathname = usePathname();
  const [isOnline] = useState(true);
  const [scrolled, setScrolled] = useState(false);

  // Detect scroll for sticky blur effect
  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 4);
    window.addEventListener('scroll', handler, { passive: true });
    return () => window.removeEventListener('scroll', handler);
  }, []);

  return (
    <header
      id="main-navbar"
      className={clsx(
        'fixed top-0 left-0 right-0 z-50 flex items-center gap-4 px-4 lg:px-6',
        'border-b border-[var(--border-subtle)]',
        'transition-all duration-300',
        scrolled
          ? 'bg-[var(--surface-0)]/90 backdrop-blur-xl shadow-[0_1px_0_var(--border-subtle)]'
          : 'bg-[var(--surface-0)]/70 backdrop-blur-md',
      )}
      style={{ height: 'var(--navbar-height)' }}
    >
      {/* ── Logo ───────────────────────────── */}
      <Link
        href="/"
        id="nav-logo"
        className="flex items-center gap-2.5 shrink-0 group"
        aria-label="Smart Solar Guardian home"
      >
        {/* Solar icon mark */}
        <div className="relative flex h-8 w-8 items-center justify-center rounded-lg bg-solar-500/10 border border-solar-500/30 group-hover:border-solar-400/60 transition-colors duration-200">
          <Zap className="h-4 w-4 text-solar-400 group-hover:text-solar-300 transition-colors" />
          {/* Glow ring */}
          <span className="absolute inset-0 rounded-lg animate-pulse-solar opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
        </div>

        {/* Brand name */}
        <div className="flex flex-col leading-none">
          <span className="font-display text-sm font-bold tracking-tight text-[var(--text-primary)] group-hover:text-solar-300 transition-colors">
            SOLAR
          </span>
          <span className="font-mono text-2xs tracking-[0.2em] uppercase text-[var(--text-muted)]">
            Guardian
          </span>
        </div>
      </Link>

      {/* ── Breadcrumb / page title ─────────── */}
      <div className="hidden md:flex items-center gap-2 text-[var(--text-muted)] text-xs font-mono">
        <ChevronDown className="h-3 w-3 -rotate-90" />
        <span className="capitalize tracking-wide">
          {pathname === '/' ? 'Dashboard' : pathname.replace('/', '').replace('-', ' ')}
        </span>
      </div>

      {/* ── Spacer ─────────────────────────── */}
      <div className="flex-1" />

      {/* ── Right-side controls ─────────────── */}
      <div className="flex items-center gap-1 sm:gap-2">
        {/* Live status */}
        <div className="px-2">
          <LiveIndicator isOnline={isOnline} />
        </div>

        {/* System stats chip */}
        <div className="hidden lg:flex items-center gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-2)] px-3 py-1.5">
          <div className="flex items-center gap-1.5">
            <div className="h-1.5 w-1.5 rounded-full bg-energy-500 animate-pulse" />
            <span className="font-mono text-2xs text-energy-400">18.4 kW</span>
          </div>
          <div className="h-3 w-px bg-[var(--border-subtle)]" />
          <div className="flex items-center gap-1.5">
            <div className="h-1.5 w-1.5 rounded-full bg-solar-500 animate-pulse" style={{ animationDelay: '0.5s' }} />
            <span className="font-mono text-2xs text-solar-400">94.2%</span>
          </div>
        </div>

        {/* Alerts */}
        <AlertBell alerts={MOCK_ALERTS} />

        {/* Settings */}
        <Link
          href="/admin"
          id="nav-settings"
          aria-label="Settings"
          className="btn btn--ghost btn--icon"
        >
          <Settings className="h-4 w-4" />
        </Link>

        {/* Theme */}
        <ThemeToggle />

        {/* Avatar / user chip */}
        <button
          id="nav-user-avatar"
          aria-label="User profile"
          className="ml-1 flex h-8 w-8 items-center justify-center rounded-full border border-solar-500/30 bg-solar-500/10 font-display text-xs font-bold text-solar-400 hover:border-solar-400/60 transition-colors"
        >
          SG
        </button>

        {/* Mobile menu button */}
        <button
          id="mobile-menu-toggle"
          aria-label={isMobileMenuOpen ? 'Close menu' : 'Open menu'}
          onClick={onMobileMenuToggle}
          className="btn btn--ghost btn--icon lg:hidden"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={isMobileMenuOpen ? 'close' : 'menu'}
              initial={{ rotate: -45, opacity: 0 }}
              animate={{ rotate: 0,   opacity: 1 }}
              exit={{    rotate:  45, opacity: 0 }}
              transition={{ duration: 0.15 }}
            >
              {isMobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </motion.div>
          </AnimatePresence>
        </button>
      </div>
    </header>
  );
}
