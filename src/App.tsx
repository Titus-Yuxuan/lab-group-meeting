import React from 'react';
import { BrowserRouter, HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { GlassStyles, GlassSurfaceProvider } from '@/components/liquid-glass';
import { GlassToaster } from '@/components/liquid-glass/glass-toast';
import { AppProvider } from '@/lib/app-context';
import { AuthProvider } from '@/lib/auth';
import { LiveMembersProvider } from '@/lib/members';
import { LiveContentProvider } from '@/lib/content';
import { getBase, isOfflinePreview } from '@/lib/data';
import { AppShell } from '@/components/AppShell';
import { AccessGate } from '@/components/AccessGate';

import { HomePage } from '@/pages/HomePage';
import { ReportsPage } from '@/pages/ReportsPage';
import { ReportDetailPage } from '@/pages/ReportDetailPage';
import { MembersPage } from '@/pages/MembersPage';
import { MemberDetailPage } from '@/pages/MemberDetailPage';
import { AuthPage } from '@/pages/AuthPage';
import { AdminPage } from '@/pages/AdminPage';
import { SchedulePage } from '@/pages/SchedulePage';
import { PublicationsPage } from '@/pages/PublicationsPage';
import { ResourcesPage } from '@/pages/ResourcesPage';
import { GuidePage } from '@/pages/GuidePage';
import { SubmitPage } from '@/pages/SubmitPage';

function AppRoutes() {
  return (
    <AppShell>
      <Routes>
        {/* Chinese (Default) */}
        <Route path="/" element={<HomePage />} />
        <Route path="/reports" element={<AccessGate mode="login"><ReportsPage /></AccessGate>} />
        <Route path="/reports/" element={<AccessGate mode="login"><ReportsPage /></AccessGate>} />
        <Route path="/reports/:slug" element={<AccessGate mode="login"><ReportDetailPage /></AccessGate>} />
        <Route path="/members" element={<MembersPage />} />
        <Route path="/members/" element={<MembersPage />} />
        <Route path="/members/join" element={<Navigate to="/auth?tab=register" replace />} />
        <Route path="/members/join/" element={<Navigate to="/auth?tab=register" replace />} />
        <Route path="/members/:id" element={<AccessGate mode="login"><MemberDetailPage /></AccessGate>} />
        <Route path="/schedule" element={<AccessGate mode="login"><SchedulePage /></AccessGate>} />
        <Route path="/publications" element={<PublicationsPage />} />
        <Route path="/resources" element={<AccessGate mode="login"><ResourcesPage /></AccessGate>} />
        <Route path="/guide" element={<AccessGate mode="login"><GuidePage /></AccessGate>} />
        <Route path="/guide/" element={<AccessGate mode="login"><GuidePage /></AccessGate>} />
        <Route path="/guide/templates" element={<Navigate to="/guide/" replace />} />
        <Route path="/submit" element={<AccessGate mode="lab-member"><SubmitPage /></AccessGate>} />
        <Route path="/submit/" element={<AccessGate mode="lab-member"><SubmitPage /></AccessGate>} />
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/auth/" element={<AuthPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="/admin/" element={<AdminPage />} />

        {/* English Mirror */}
        <Route path="/en" element={<HomePage />} />
        <Route path="/en/" element={<HomePage />} />
        <Route path="/en/reports" element={<AccessGate mode="login"><ReportsPage /></AccessGate>} />
        <Route path="/en/reports/" element={<AccessGate mode="login"><ReportsPage /></AccessGate>} />
        <Route path="/en/reports/:slug" element={<AccessGate mode="login"><ReportDetailPage /></AccessGate>} />
        <Route path="/en/members" element={<MembersPage />} />
        <Route path="/en/members/" element={<MembersPage />} />
        <Route path="/en/members/join" element={<Navigate to="/en/auth?tab=register" replace />} />
        <Route path="/en/members/join/" element={<Navigate to="/en/auth?tab=register" replace />} />
        <Route path="/en/members/:id" element={<AccessGate mode="login"><MemberDetailPage /></AccessGate>} />
        <Route path="/en/schedule" element={<AccessGate mode="login"><SchedulePage /></AccessGate>} />
        <Route path="/en/publications" element={<PublicationsPage />} />
        <Route path="/en/resources" element={<AccessGate mode="login"><ResourcesPage /></AccessGate>} />
        <Route path="/en/guide" element={<AccessGate mode="login"><GuidePage /></AccessGate>} />
        <Route path="/en/guide/" element={<AccessGate mode="login"><GuidePage /></AccessGate>} />
        <Route path="/en/guide/templates" element={<Navigate to="/en/guide/" replace />} />
        <Route path="/en/submit" element={<AccessGate mode="lab-member"><SubmitPage /></AccessGate>} />
        <Route path="/en/submit/" element={<AccessGate mode="lab-member"><SubmitPage /></AccessGate>} />
        <Route path="/en/auth" element={<AuthPage />} />
        <Route path="/en/auth/" element={<AuthPage />} />
        <Route path="/en/admin" element={<AdminPage />} />
        <Route path="/en/admin/" element={<AdminPage />} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
}

export default function App() {
  const inner = (
    <AppProvider>
      <AuthProvider>
        <LiveMembersProvider>
          <LiveContentProvider>
            <AppRoutes />
            <GlassToaster gather={false} side="top" align="end" />
          </LiveContentProvider>
        </LiveMembersProvider>
      </AuthProvider>
    </AppProvider>
  );

  if (isOfflinePreview) {
    return (
      <GlassSurfaceProvider surface="hybrid">
        <GlassStyles />
        <HashRouter>{inner}</HashRouter>
      </GlassSurfaceProvider>
    );
  }

  const basename = getBase().replace(/\/$/, '') || '/';
  return (
    <GlassSurfaceProvider surface="hybrid">
      <GlassStyles />
      <BrowserRouter basename={basename}>{inner}</BrowserRouter>
    </GlassSurfaceProvider>
  );
}
