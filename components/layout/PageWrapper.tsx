'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { clsx } from 'clsx';
import { Navbar }  from '@/components/layout/Navbar';
import { Sidebar } from '@/components/layout/Sidebar';
import { Footer }  from '@/components/layout/Footer';

interface PageWrapperProps {
  children: React.ReactNode;
  /** Pass false to remove the sidebar (e.g., landing/auth pages) */
  showSidebar?: boolean;
  /** Pass false to remove the footer */
  showFooter?: boolean;
  /** Extra className on the <main> element */
  className?: string;
  /** Optional page title */
  title?: string;
  /** Optional page description */
  description?: string;
}

/**
 * PageWrapper
 *
 * Assembles the full shell:
 *   ┌───────────────────────────────────┐
 *   │            Navbar (fixed)         │
 *   ├──────────┬────────────────────────┤
 *   │  Sidebar │   <main> children      │
 *   │ (fixed)  │                        │
 *   │          ├────────────────────────┤
 *   │          │       Footer           │
 *   └──────────┴────────────────────────┘
 *
 * The sidebar and navbar heights / widths are controlled by
 * CSS custom properties (--navbar-height, --sidebar-width)
 * so changing them in globals.css propagates everywhere.
 */
export function PageWrapper({
  children,
  showSidebar = true,
  showFooter  = true,
  title,
  description,
  className,
}: PageWrapperProps) {
  const [sidebarCollapsed, setSidebarCollapsed]     = useState(false);
  const [mobileMenuOpen,   setMobileMenuOpen]       = useState(false);

  const sidebarPx = showSidebar ? (sidebarCollapsed ? 68 : 240) : 0;

  return (
    <div className="min-h-screen bg-[var(--surface-1)]">
      {/* ── Fixed Navbar ──────────────────────────── */}
      <Navbar
        onMobileMenuToggle={() => setMobileMenuOpen((v) => !v)}
        isMobileMenuOpen={mobileMenuOpen}
      />

      {/* ── Sidebar ────────────────────────────────── */}
      {showSidebar && (
        <Sidebar
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
          mobileOpen={mobileMenuOpen}
          onMobileClose={() => setMobileMenuOpen(false)}
        />
      )}

      {/* ── Body (shifts right to clear fixed sidebar) ─ */}
      <motion.div
        className="flex flex-col min-h-screen"
        animate={{ paddingLeft: sidebarPx }}
        transition={{ type: 'spring', stiffness: 400, damping: 38 }}
        style={{ paddingTop: 'var(--navbar-height)' }}
      >
        {/* ── Page main content ───────────────────── */}
        <main
          id="page-main-content"
          className={clsx('flex-1 page-main', className)}
        >
          {(title || description) && (
            <div className="mb-6">
              {title && <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)]">{title}</h1>}
              {description && <p className="text-[var(--text-secondary)] mt-1">{description}</p>}
            </div>
          )}
          {children}
        </main>

        {/* ── Footer ─────────────────────────────── */}
        {showFooter && <Footer />}
      </motion.div>
    </div>
  );
}
