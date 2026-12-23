import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bell,
  LayoutDashboard,
  Moon,
  Radar,
  Sun,
  UserCircle2,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { LanguageSelector } from '../components/LanguageSelector';
import { VerificationBadge } from '../components/StatusBadge';
import { RoutePath, UserProfile } from '../types';
import { useTheme } from '../contexts/ThemeContext';
import { useLanguage } from '../contexts/LanguageContext';

interface AppShellProps {
  profile: UserProfile;
  route: RoutePath;
  onNavigate: (route: RoutePath) => void;
  unreadCount: number;
  globalEmergencyMode: boolean;
  onSignOut: () => void;
  onLanguageChange: (lang: UserProfile['language']) => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  profile,
  route,
  onNavigate,
  unreadCount,
  globalEmergencyMode,
  onSignOut,
  onLanguageChange,
  children,
}) => {
  const { theme, toggleTheme } = useTheme();
  const { language, t } = useLanguage();

  const navItems: { id: RoutePath; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'dashboard', label: t('navDashboard'), icon: LayoutDashboard },
    { id: 'map', label: t('navMap'), icon: Radar },
    { id: 'notifications', label: t('navNotifications'), icon: Bell },
    { id: 'profile', label: t('navProfile'), icon: UserCircle2 },
  ];

  return (
    <div className="min-h-screen bg-[#F4F8F5] dark:bg-[#07100B] text-[#0B1F14] dark:text-[#ECFDF5] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:flex-col md:w-64 md:fixed md:inset-y-0 bg-white dark:bg-[#0F1D15] border-r border-[#DCE8E0] dark:border-[#284634] z-30">
        <div className="px-5 py-5 border-b border-[#DCE8E0] dark:border-[#284634]">
          <Logo size={36} withWordmark />
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                  active
                    ? 'bg-[#114B29] text-white shadow-sm dark:bg-[#10B981] dark:text-[#072916]'
                    : 'text-[#114B29]/80 hover:bg-[#F4F8F5] dark:text-[#D6F7E8]/75 dark:hover:bg-[#1A683B]/20'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4.5 h-4.5" />
                  {item.label}
                </span>
                {item.id === 'notifications' && unreadCount > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                      active
                        ? 'bg-white/20 text-white dark:bg-[#072916]/20 dark:text-[#072916]'
                        : 'bg-[#EA580C] text-white'
                    }`}
                  >
                    {unreadCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#DCE8E0] dark:border-[#284634] space-y-3">
          <div className="rounded-xl bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634] p-3">
            <div className="flex items-center gap-2.5">
              {profile.photoURL ? (
                <img
                  src={profile.photoURL}
                  alt={profile.displayName}
                  className="w-9 h-9 rounded-xl object-cover border border-[#DCE8E0] dark:border-[#284634]"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-9 h-9 rounded-xl bg-[#114B29] text-[#D6F7E8] flex items-center justify-center font-bold text-sm">
                  {profile.displayName.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold truncate text-[#072916] dark:text-white">
                  {profile.displayName}
                </div>
                <div className="flex items-center gap-1 text-[10px] font-mono text-[#1A683B] dark:text-[#34D399]">
                  {profile.verificationStatus === 'APPROVED' && (
                    <ShieldCheck className="w-3 h-3" />
                  )}
                  {profile.role}
                </div>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#114B29] hover:bg-red-50 hover:text-red-700 dark:text-[#D6F7E8]/80 dark:hover:bg-red-950/40 dark:hover:text-red-300 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            {t('signOut')}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 md:pl-64 flex flex-col min-w-0">
        {globalEmergencyMode && (
          <div className="bg-[#EA580C] text-white text-xs font-bold px-4 py-2 text-center tracking-wide">
            GLOBAL EMERGENCY RESCUE MODE ACTIVE — Prioritize urgent perishable batches immediately.
          </div>
        )}

        {/* Glassmorphic Top Bar */}
        <header className="sticky top-0 z-20 glass-bar px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="md:hidden">
              <Logo size={32} />
            </div>
            <div className="flex items-center gap-2 min-w-0">
              <span className="px-2.5 py-1 rounded-lg bg-[#072916] text-[#34D399] font-mono text-[11px] font-bold tracking-wider uppercase dark:bg-[#10B981]/20">
                {profile.role}
              </span>
              <div className="hidden sm:block">
                <VerificationBadge status={profile.verificationStatus} />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <LanguageSelector value={language} onChange={onLanguageChange} variant="compact" />
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="w-9 h-9 rounded-xl border border-[#DCE8E0] dark:border-[#284634] bg-white dark:bg-[#0F1D15] flex items-center justify-center text-[#114B29] dark:text-[#34D399] hover:border-[#10B981] transition-colors"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-10 max-w-7xl w-full mx-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={route}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22 }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Primary mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/90 dark:bg-[#0F1D15]/95 backdrop-blur-xl border-t border-[#DCE8E0] dark:border-[#284634] px-2 py-1.5 flex items-center justify-around"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = route === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`relative flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl text-[10px] font-semibold transition-colors ${
                active
                  ? 'text-[#114B29] dark:text-[#34D399]'
                  : 'text-[#114B29]/55 dark:text-[#D6F7E8]/55'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
              {item.id === 'notifications' && unreadCount > 0 && (
                <span className="absolute top-1 right-2.5 w-2 h-2 rounded-full bg-[#EA580C]" />
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
};
