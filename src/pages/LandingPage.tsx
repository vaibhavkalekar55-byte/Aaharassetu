import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Globe,
  Moon,
  QrCode,
  Radar,
  ShieldCheck,
  Sparkles,
  Sun,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { LanguageSelector } from '../components/LanguageSelector';
import { useLanguage } from '../contexts/LanguageContext';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';

export const LandingPage: React.FC = () => {
  const { language, setLanguage, t } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const { signInWithGoogle, authError, clearAuthError } = useAuth();
  const [signingIn, setSigningIn] = useState(false);

  const handleGoogleSignIn = async () => {
    clearAuthError();
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } catch {
      // handled in AuthContext
    } finally {
      setSigningIn(false);
    }
  };

  const pillars = [
    {
      icon: QrCode,
      title: t('pillarQrTitle'),
      desc: t('pillarQrDesc'),
      tag: 'SHA-256 Ledger',
      accent: 'from-[#10B981]/20 to-[#34D399]/5 text-[#34D399] border-[#34D399]/25',
    },
    {
      icon: Radar,
      title: t('pillarGpsTitle'),
      desc: t('pillarGpsDesc'),
      tag: 'Haversine Match',
      accent: 'from-[#F59E0B]/20 to-[#EA580C]/5 text-[#FCD34D] border-[#F59E0B]/25',
    },
    {
      icon: Sparkles,
      title: t('pillarAiTitle'),
      desc: t('pillarAiDesc'),
      tag: 'Voice + 7 Langs',
      accent: 'from-[#34D399]/20 to-[#10B981]/5 text-[#D6F7E8] border-[#10B981]/30',
    },
  ];

  return (
    <div className="min-h-screen bg-[#072916] text-white relative overflow-hidden">
      {/* Atmospheric Layered Background */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 18% 12%, rgba(16,185,129,0.28) 0%, transparent 46%), radial-gradient(circle at 82% 28%, rgba(234,88,12,0.14) 0%, transparent 40%), linear-gradient(155deg, #072916 0%, #0B3A20 48%, #071A10 100%)',
        }}
      />
      <div className="pointer-events-none absolute inset-0 subtle-grid opacity-40" />

      {/* Top Navigation Bar */}
      <header className="relative z-10 max-w-7xl mx-auto px-5 sm:px-8 h-20 flex items-center justify-between gap-4">
        <Logo size={40} withWordmark light />
        <div className="flex items-center gap-2.5">
          <LanguageSelector value={language} onChange={setLanguage} variant="dark-compact" />
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            className="w-9 h-9 rounded-xl bg-white/10 border border-white/20 backdrop-blur-md flex items-center justify-center text-[#D6F7E8] hover:bg-white/20 transition-colors"
          >
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Hero */}
      <main className="relative z-10 max-w-7xl mx-auto px-5 sm:px-8 pt-8 pb-20 lg:pt-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Story Column */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="lg:col-span-7 space-y-6"
          >
            {/* Floating Status Pills */}
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#10B981]/18 border border-[#34D399]/40 text-[#D6F7E8] font-mono text-[11px] font-bold tracking-[0.12em]">
                <span className="w-2 h-2 rounded-full bg-[#34D399] animate-pulse" />
                {t('heroPillRealtime')}
              </span>
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/20 text-[#D6F7E8] font-mono text-[11px] font-bold tracking-[0.12em]">
                <Globe className="w-3.5 h-3.5 text-[#F59E0B]" />
                {t('heroPillLanguages')}
              </span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.06] text-white">
              {t('heroHeadline')}
            </h1>

            <p className="text-base sm:text-lg text-[#D6F7E8]/80 max-w-2xl leading-relaxed">
              {t('heroSubheadline')}
            </p>

            <div className="flex flex-wrap items-center gap-6 pt-2 text-xs font-mono text-[#D6F7E8]/75">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#34D399]" />
                <span>Verified NGO Chain</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#EA580C]" />
                <span>{t('tagline')}</span>
              </div>
            </div>
          </motion.div>

          {/* Right Google Sign-In Card */}
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="lg:col-span-5"
          >
            <div className="rounded-3xl bg-white/95 dark:bg-[#0F1D15]/95 text-[#072916] dark:text-white border border-white/40 dark:border-[#284634] shadow-[0_24px_60px_rgba(0,0,0,0.4)] p-7 sm:p-8 backdrop-blur-xl space-y-6">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-[0.12em] text-[#114B29] dark:text-[#34D399]">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Zero-Trust Food Rescue Grid
                </div>
                <h2 className="font-display text-2xl font-extrabold tracking-tight">
                  {t('signInCardTitle')}
                </h2>
                <p className="text-sm text-[#1A683B]/80 dark:text-[#D6F7E8]/70 leading-relaxed">
                  {t('signInCardSub')}
                </p>
              </div>

              {authError && (
                <div className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 px-3.5 py-2.5 text-xs text-red-800 dark:text-red-200">
                  {authError}
                </div>
              )}

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={signingIn}
                className="w-full h-13 px-5 rounded-2xl bg-[#114B29] hover:bg-[#1A683B] dark:bg-[#10B981] dark:hover:bg-[#34D399] text-white dark:text-[#072916] font-display font-bold text-sm shadow-lg shadow-[#114B29]/25 transition-all flex items-center justify-center gap-3 disabled:opacity-60"
              >
                <svg className="w-5 h-5 bg-white rounded-full p-0.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M23.5 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.57-5.17 3.57-8.82z" />
                  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
                  <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
                  <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
                </svg>
                <span>{signingIn ? 'Connecting Google...' : t('signInGoogle')}</span>
                <ArrowRight className="w-4 h-4 ml-auto" />
              </button>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#DCE8E0] dark:border-[#284634] text-center">
                <div>
                  <div className="font-mono text-xs font-bold text-[#114B29] dark:text-[#34D399]">DONOR</div>
                  <div className="text-[10px] text-[#1A683B]/70 dark:text-[#D6F7E8]/60">Instant Access</div>
                </div>
                <div>
                  <div className="font-mono text-xs font-bold text-[#EA580C]">NGO</div>
                  <div className="text-[10px] text-[#1A683B]/70 dark:text-[#D6F7E8]/60">Verified Gate</div>
                </div>
                <div>
                  <div className="font-mono text-xs font-bold text-[#114B29] dark:text-[#34D399]">RIDER</div>
                  <div className="text-[10px] text-[#1A683B]/70 dark:text-[#D6F7E8]/60">Live Dispatch</div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>

        {/* 3 Pillar Cards */}
        <section className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-5">
          {pillars.map((p, idx) => {
            const Icon = p.icon;
            return (
              <motion.div
                key={p.title}
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.18 + idx * 0.08 }}
                className="rounded-2xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/15 backdrop-blur-lg p-6 transition-colors space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className={`w-11 h-11 rounded-xl bg-gradient-to-br border flex items-center justify-center ${p.accent}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="font-mono text-[10px] uppercase tracking-widest text-[#D6F7E8]/60">
                    {p.tag}
                  </span>
                </div>
                <h3 className="font-display text-lg font-bold text-white">{p.title}</h3>
                <p className="text-sm text-[#D6F7E8]/75 leading-relaxed">{p.desc}</p>
              </motion.div>
            );
          })}
        </section>
      </main>
    </div>
  );
};
