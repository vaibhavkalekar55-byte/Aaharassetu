import React, { useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { ThemeProvider, useTheme } from './contexts/ThemeContext';
import { LanguageProvider } from './contexts/LanguageContext';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ToastProvider, useToast } from './components/Toast';
import { useFirestoreData } from './hooks/useFirestoreData';
import { AppShell } from './layouts/AppShell';
import { LandingPage } from './pages/LandingPage';
import { RoleOnboardingPage } from './pages/RoleOnboardingPage';
import { DonorDashboard } from './pages/DonorDashboard';
import { NgoDashboard } from './pages/NgoDashboard';
import { VolunteerDashboard } from './pages/VolunteerDashboard';
import { AdminConsole } from './pages/AdminConsole';
import { LiveRescueMapPage } from './pages/LiveRescueMapPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { ProfilePage } from './pages/ProfilePage';
import { AaharaCopilot } from './components/AaharaCopilot';
import { Logo } from './components/Logo';
import { RoutePath } from './types';
import { updateVolunteerPresence } from './services/dataService';
import { exportToSafeCsv } from './utils/csv';

const WorkspaceApp: React.FC = () => {
  const { profile, loading, needsOnboarding, signOut, syncLanguage } = useAuth();
  const { toggleTheme } = useTheme();
  const { showToast } = useToast();
  const data = useFirestoreData(profile);

  const [route, setRoute] = useState<RoutePath>('dashboard');
  const [openCreateExternal, setOpenCreateExternal] = useState(false);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#072916] flex flex-col items-center justify-center gap-4 text-white">
        <Logo size={52} light />
        <div className="font-mono text-xs tracking-[0.2em] text-[#34D399] animate-pulse">
          CONNECTING AAHARASETU...
        </div>
      </div>
    );
  }

  if (!profile) {
    if (needsOnboarding) return <RoleOnboardingPage />;
    return <LandingPage />;
  }

  const unreadCount = data.notifications.filter((n) => !n.isRead).length;

  const renderDashboard = () => {
    switch (profile.role) {
      case 'DONOR':
        return (
          <DonorDashboard
            profile={profile}
            donations={data.donations}
            directory={data.directory}
            qrVerifications={data.qrVerifications}
            openCreateExternal={openCreateExternal}
            onCloseCreateExternal={() => setOpenCreateExternal(false)}
          />
        );
      case 'NGO':
        return (
          <NgoDashboard
            profile={profile}
            donations={data.donations}
            directory={data.directory}
            distributions={data.distributions}
            platformConfig={data.platformConfig}
          />
        );
      case 'VOLUNTEER':
        return (
          <VolunteerDashboard
            profile={profile}
            donations={data.donations}
            directory={data.directory}
          />
        );
      case 'ADMIN':
        return (
          <AdminConsole
            profile={profile}
            donations={data.donations}
            directory={data.directory}
            complaints={data.complaints}
            qrVerifications={data.qrVerifications}
            platformConfig={data.platformConfig}
          />
        );
    }
  };

  const handleToggleOnline = async () => {
    if (profile.role !== 'VOLUNTEER') return;
    const next = !profile.isOnline;
    await updateVolunteerPresence(
      profile.uid,
      profile.displayName,
      next,
      profile.location,
      profile.gpsSharingEnabled
    );
    showToast(next ? 'You are now Online.' : 'You are now Offline.');
  };

  const handleAdminExport = () => {
    if (profile.role !== 'ADMIN') return;
    exportToSafeCsv(
      `aaharasetu-ledger-${new Date().toISOString().slice(0, 10)}.csv`,
      ['ID', 'Title', 'Category', 'Qty (kg)', 'Meals', 'Status', 'Donor', 'NGO'],
      data.donations.map((d) => [
        d.id,
        d.title,
        d.category,
        d.quantityKg,
        d.estimatedMeals,
        d.status,
        d.donorOrg || d.donorName,
        d.acceptedByNgoName || '',
      ])
    );
    showToast('Safe CSV exported.');
  };

  return (
    <AppShell
      profile={profile}
      route={route}
      onNavigate={setRoute}
      unreadCount={unreadCount}
      globalEmergencyMode={data.platformConfig.globalEmergencyMode}
      onSignOut={() => void signOut()}
      onLanguageChange={(l) => void syncLanguage(l)}
    >
      {data.error && (
        <div className="mb-4 rounded-xl px-4 py-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200">
          Sync notice: {data.error}
        </div>
      )}

      {route === 'dashboard' && renderDashboard()}
      {route === 'map' && (
        <LiveRescueMapPage
          profile={profile}
          donations={data.donations}
          directory={data.directory}
          locationUpdates={data.locationUpdates}
        />
      )}
      {route === 'notifications' && (
        <NotificationsPage profile={profile} notifications={data.notifications} />
      )}
      {route === 'profile' && (
        <ProfilePage profile={profile} complaints={data.complaints} />
      )}

      <AaharaCopilot
        user={profile}
        donations={data.donations}
        directory={data.directory}
        unreadNotifications={unreadCount}
        onNavigate={setRoute}
        onOpenCreate={() => setOpenCreateExternal(true)}
        onToggleOnline={() => void handleToggleOnline()}
        onExportCsv={handleAdminExport}
        onToggleTheme={toggleTheme}
      />
    </AppShell>
  );
};

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <LanguageProvider>
          <ToastProvider>
            <AuthProvider>
              <WorkspaceApp />
            </AuthProvider>
          </ToastProvider>
        </LanguageProvider>
      </ThemeProvider>
    </MotionConfig>
  );
}
