'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { clsx } from 'clsx';
import {
  LayoutDashboard,
  SunMedium,
  Activity,
  BarChart3,
  AlertTriangle,
  Thermometer,
  Cpu,
  MapPin,
  Settings,
  HelpCircle,
  ChevronRight,
  Zap,
  TrendingUp,
} from 'lucide-react';

/* ── Navigation config ───────────────────────────────────── */
interface NavItem {
  id: string;
  label: string;
  href: string;
  icon: React.ReactNode;
  badge?: string | number;
  badgeVariant?: 'solar' | 'energy' | 'fault' | 'warning';
  description?: string;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

const NAV_SECTIONS: NavSection[] = [
  {
    title: 'Overview',
    items: [
      {
        id: 'nav-dashboard',
        label: 'Dashboard',
        href: '/dashboard',
        icon: <LayoutDashboard className="h-4 w-4" />,
        description: 'Live system overview',
      },
      {
        id: 'nav-live-view',
        label: 'Live Twin',
        href: '/twin/PANEL-001',
        icon: <Activity className="h-4 w-4" />,
        badge: 'LIVE',
        badgeVariant: 'energy',
        description: 'Real-time panel feeds',
      },
      {
        id: 'nav-map',
        label: 'Site Map',
        href: '/dashboard',
        icon: <MapPin className="h-4 w-4" />,
        description: 'Panel layout & positioning',
      },
    ],
  },
  {
    title: 'Monitoring',
    items: [
      {
        id: 'nav-panels',
        label: 'Panels',
        href: '/panel/PANEL-001',
        icon: <SunMedium className="h-4 w-4" />,
        badge: 20,
        description: 'Individual panel telemetry',
      },
      {
        id: 'nav-alerts',
        label: 'Alerts',
        href: '/admin',
        icon: <AlertTriangle className="h-4 w-4" />,
        badge: 3,
        badgeVariant: 'fault',
        description: 'Faults & warnings',
      },
      {
        id: 'nav-thermal',
        label: 'Thermal',
        href: '/panel/PANEL-001',
        icon: <Thermometer className="h-4 w-4" />,
        description: 'Temperature mapping',
      },
    ],
  },
  {
    title: 'Analytics',
    items: [
      {
        id: 'nav-performance',
        label: 'Performance',
        href: '/analytics',
        icon: <TrendingUp className="h-4 w-4" />,
        description: 'Efficiency & output trends',
      },
      {
        id: 'nav-energy',
        label: 'Energy',
        href: '/analytics',
        icon: <Zap className="h-4 w-4" />,
        description: 'Power generation reports',
      },
      {
        id: 'nav-reports',
        label: 'Reports',
        href: '/analytics',
        icon: <BarChart3 className="h-4 w-4" />,
        description: 'Export & schedule',
      },
    ],
  },
  {
    title: 'System',
    items: [
      {
        id: 'nav-inverters',
        label: 'Inverters',
        href: '/admin',
        icon: <Cpu className="h-4 w-4" />,
        description: 'Inverter health & config',
      },
      {
        id: 'nav-settings',
        label: 'Settings',
        href: '/admin',
        icon: <Settings className="h-4 w-4" />,
        description: 'System configuration',
      },
      {
        id: 'nav-help',
        label: 'Help',
        href: '/dashboard',
        icon: <HelpCircle className="h-4 w-4" />,
        description: 'Documentation',
      },
    ],
  },
];

/* ── Badge variant map ────────────────────────────────────── */
const badgeClass: Record<NonNullable<NavItem['badgeVariant']>, string> = {
  solar:   'badge badge--solar',
  energy:  'badge badge--online',
  fault:   'badge badge--fault',
  warning: 'badge badge--warning',
};

/* ── Single nav item ─────────────────────────────────────── */
function SidebarNavItem({ item, collapsed }: { item: NavItem; collapsed: boolean }) {
  const pathname = usePathname();
  const isActive = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));

  return (
    <Link
      id={item.id}
      href={item.href}
      title={collapsed ? item.label : undefined}
      aria-current={isActive ? 'page' : undefined}
      className={clsx(
        'nav-item group relative w-full',
        isActive && 'nav-item--active',
        collapsed && 'justify-center px-2'
      )}
    >
      {/* Active left indicator bar */}
      {isActive && (
        <motion.div
          layoutId="sidebar-active-bar"
          className="absolute -left-3 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-solar-400 shadow-solar"
          transition={{ type: 'spring', stiffness: 500, damping: 35 }}
        />
      )}

      {/* Icon */}
      <span className={clsx(
        'shrink-0 transition-colors duration-150',
        isActive ? 'text-solar-400' : 'text-[var(--text-muted)] group-hover:text-[var(--text-primary)]'
      )}>
        {item.icon}
      </span>

      {/* Label + badge */}
      <AnimatePresence initial={false}>
        {!collapsed && (
          <motion.span
            className="flex flex-1 items-center justify-between overflow-hidden"
            initial={{ opacity: 0, width: 0 }}
            animate={{ opacity: 1, width: 'auto' }}
            exit={{    opacity: 0, width: 0 }}
            transition={{ duration: 0.2, ease: 'easeInOut' }}
          >
            <span className="truncate text-sm">{item.label}</span>
            {item.badge !== undefined && (
              <span className={clsx(
                item.badgeVariant ? badgeClass[item.badgeVariant] : 'badge badge--offline',
                'ml-auto shrink-0 text-2xs py-0.5 px-1.5'
              )}>
                {item.badge}
              </span>
            )}
          </motion.span>
        )}
      </AnimatePresence>
    </Link>
  );
}

/* ── Sidebar props ───────────────────────────────────────── */
interface SidebarProps {
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  /** Mobile: when true the sidebar slides in over content */
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}

/* ── Main Sidebar ────────────────────────────────────────── */
export function Sidebar({
  collapsed = false,
  onToggleCollapse,
  mobileOpen = false,
  onMobileClose,
}: SidebarProps) {
  const sidebarWidth = collapsed ? 68 : 240;

  const SidebarContent = () => (
    <nav className="flex h-full flex-col" aria-label="Primary navigation">
      {/* ── Collapse toggle (desktop) ──────── */}
      {onToggleCollapse && (
        <button
          id="sidebar-collapse-toggle"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          onClick={onToggleCollapse}
          className={clsx(
            'mx-3 mb-2 flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] px-2 py-1.5',
            'font-mono text-2xs text-[var(--text-muted)] hover:border-[var(--border-default)] hover:text-[var(--text-secondary)]',
            'transition-colors duration-150',
            collapsed && 'justify-center'
          )}
        >
          <motion.div animate={{ rotate: collapsed ? 0 : 180 }} transition={{ duration: 0.2 }}>
            <ChevronRight className="h-3 w-3" />
          </motion.div>
          {!collapsed && <span>Collapse</span>}
        </button>
      )}

      {/* ── Nav sections ──────────────────── */}
      <div className="flex-1 space-y-5 overflow-y-auto overflow-x-hidden scrollbar-hide px-3 pb-4">
        {NAV_SECTIONS.map((section) => (
          <div key={section.title}>
            {/* Section label */}
            <AnimatePresence initial={false}>
              {!collapsed && (
                <motion.p
                  className="section-label mb-2 px-1"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{    opacity: 0 }}
                  transition={{ duration: 0.15 }}
                >
                  {section.title}
                </motion.p>
              )}
            </AnimatePresence>

            {/* Items */}
            <ul className="space-y-0.5">
              {section.items.map((item) => (
                <li key={item.id}>
                  <SidebarNavItem item={item} collapsed={collapsed} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      {/* ── Bottom system status ───────────── */}
      <div className={clsx(
        'mx-3 mb-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-2)] p-3',
        collapsed && 'px-1.5 py-2 text-center'
      )}>
        {collapsed ? (
          <div className="flex justify-center">
            <div className="h-2 w-2 animate-pulse rounded-full bg-energy-500" />
          </div>
        ) : (
          <>
            <div className="section-label mb-2 text-2xs">System Status</div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-2xs text-[var(--text-muted)]">Panels Online</span>
                <span className="font-mono text-2xs text-energy-400">18 / 20</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-2xs text-[var(--text-muted)]">Output</span>
                <span className="font-mono text-2xs text-solar-400">18.4 kW</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-2xs text-[var(--text-muted)]">Efficiency</span>
                <span className="font-mono text-2xs text-energy-400">94.2%</span>
              </div>
              {/* Mini progress bar */}
              <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-[var(--surface-3)]">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-solar-600 to-solar-400"
                  initial={{ width: 0 }}
                  animate={{ width: '94.2%' }}
                  transition={{ duration: 1.2, ease: 'easeOut', delay: 0.5 }}
                />
              </div>
            </div>
          </>
        )}
      </div>
    </nav>
  );

  return (
    <>
      {/* ── Desktop sidebar ─────────────────────────────────── */}
      <motion.aside
        id="desktop-sidebar"
        aria-label="Site navigation"
        className={clsx(
          'hidden lg:flex flex-col',
          'fixed left-0 z-40 overflow-hidden',
          'border-r border-[var(--border-subtle)] bg-[var(--surface-0)]/80 backdrop-blur-xl',
        )}
        style={{ top: 'var(--navbar-height)', height: 'calc(100vh - var(--navbar-height))' }}
        animate={{ width: sidebarWidth }}
        transition={{ type: 'spring', stiffness: 400, damping: 38 }}
      >
        <div className="pt-4 h-full">
          <SidebarContent />
        </div>
      </motion.aside>

      {/* ── Mobile sidebar overlay ──────────────────────────── */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              id="mobile-sidebar-backdrop"
              className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{    opacity: 0 }}
              onClick={onMobileClose}
            />
            {/* Drawer */}
            <motion.aside
              id="mobile-sidebar"
              aria-label="Site navigation"
              className={clsx(
                'fixed left-0 z-50 flex flex-col lg:hidden',
                'border-r border-[var(--border-subtle)] bg-[var(--surface-0)] shadow-[4px_0_32px_rgba(0,0,0,0.6)]',
              )}
              style={{ top: 'var(--navbar-height)', height: 'calc(100vh - var(--navbar-height))', width: 260 }}
              initial={{ x: -260 }}
              animate={{ x: 0 }}
              exit={{    x: -260 }}
              transition={{ type: 'spring', stiffness: 420, damping: 38 }}
            >
              <div className="pt-4 h-full">
                <SidebarContent />
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
