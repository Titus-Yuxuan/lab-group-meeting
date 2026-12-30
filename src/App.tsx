import React from 'react';
import { BrowserRouter, HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { GlassStyles, GlassSurfaceProvider } from '@/components/liquid-glass';
import { GlassToaster } from '@/components/liquid-glass/glass-toast';
import { AppProvider } from '@/lib/app-context';
import { AuthProvider } from '@/lib/auth';
import { getBase, isOfflinePreview } from '@/lib/data';
import { AppShell } from '@/components/AppShell';

import { HomePage } from '@/pages/HomePage';
import { ReportsPage } from '@/pages/ReportsPage';
import { ReportDetailPage } from '@/pages/ReportDetailPage';
import { MembersPage } from '@/pages/MembersPage';
import { MemberDetailPage } from '@/pages/MemberDetailPage';
import { MemberJoinPage } from '@/pages/MemberJoinPage';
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
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/reports/" element={<ReportsPage />} />
        <Route path="/reports/:slug" element={<ReportDetailPage />} />
        <Route path="/members" element={<MembersPage />} />
        <Route path="/members/" element={<MembersPage />} />
        <Route path="/members/join" element={<MemberJoinPage />} />
        <Route path="/members/join/" element={<MemberJoinPage />} />
        <Route path="/members/:id" element={<MemberDetailPage />} />
        <Route path="/schedule" element={<SchedulePage />} />
        <Route path="/publications" element={<PublicationsPage />} />
        <Route path="/resources" element={<ResourcesPage />} />
        <Route path="/guide" element={<GuidePage />} />
        <Route path="/guide/" element={<GuidePage />} />
        <Route path="/guide/templates" element={<Navigate to="/guide/" replace />} />
        <Route path="/submit" element={<SubmitPage />} />
        <Route path="/submit/" element={<SubmitPage />} />
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/auth/" element={<AuthPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="/admin/" element={<AdminPage />} />

        {/* English Mirror */}
        <Route path="/en" element={<HomePage />} />
        <Route path="/en/" element={<HomePage />} />
        <Route path="/en/reports" element={<ReportsPage />} />
        <Route path="/en/reports/" element={<ReportsPage />} />
        <Route path="/en/reports/:slug" element={<ReportDetailPage />} />
        <Route path="/en/members" element={<MembersPage />} />
        <Route path="/en/members/" element={<MembersPage />} />
        <Route path="/en/members/join" element={<MemberJoinPage />} />
        <Route path="/en/members/join/" element={<MemberJoinPage />} />
        <Route path="/en/members/:id" element={<MemberDetailPage />} />
        <Route path="/en/schedule" element={<SchedulePage />} />
        <Route path="/en/publications" element={<PublicationsPage />} />
        <Route path="/en/resources" element={<ResourcesPage />} />
        <Route path="/en/guide" element={<GuidePage />} />
        <Route path="/en/guide/" element={<GuidePage />} />
        <Route path="/en/guide/templates" element={<Navigate to="/en/guide/" replace />} />
        <Route path="/en/submit" element={<SubmitPage />} />
        <Route path="/en/submit/" element={<SubmitPage />} />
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
        <AppRoutes />
        <GlassToaster gather={false} side="top" align="end" />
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
