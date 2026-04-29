'use client';

/**
 * app/admin/page.tsx
 * Admin control panel for managing the simulation engine, model reloading, and triage.
 */

import React from 'react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { CommandPanel } from '@/components/admin/CommandPanel';
import { AlertManager } from '@/components/admin/AlertManager';
import { SystemHealthDials } from '@/components/admin/SystemHealthDials';
import { UserActivityLog } from '@/components/admin/UserActivityLog';

export default function AdminPage() {
  return (
    <PageWrapper 
      title="System Administration" 
      description="Engine controls, alert triage, and system vitals"
    >
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        
        {/* Left Column: Command & Health */}
        <div className="lg:col-span-2 flex flex-col gap-6">
          <SystemHealthDials />
          <CommandPanel className="flex-1" />
        </div>

        {/* Right Column: Triage & Audit */}
        <div className="lg:col-span-1 flex flex-col gap-6">
          <AlertManager className="h-[400px]" />
          <UserActivityLog className="flex-1 min-h-[300px]" />
        </div>

      </div>
    </PageWrapper>
  );
}
