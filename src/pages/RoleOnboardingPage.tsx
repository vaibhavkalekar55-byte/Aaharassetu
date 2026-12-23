import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Building2,
  CheckCircle2,
  HandHeart,
  MapPin,
  ShieldAlert,
  Truck,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useToast } from '../components/Toast';
import { GeoPoint, UserRole } from '../types';

export const RoleOnboardingPage: React.FC = () => {
  const { firebaseUser, isAuthorizedAdmin, completeOnboarding, signOut } = useAuth();
  const { t } = useLanguage();
  const { showToast } = useToast();

  const [role, setRole] = useState<UserRole>('DONOR');
  const [displayName, setDisplayName] = useState(firebaseUser?.displayName || '');
  const [organizationName, setOrganizationName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [serviceRadiusKm, setServiceRadiusKm] = useState(15);
  const [location, setLocation] = useState<GeoPoint | undefined>(undefined);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const roles: {
    id: UserRole;
    title: string;
    desc: string;
    badge: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      id: 'DONOR',
      title: t('roleDonor'),
      desc: t('roleDonorDesc'),
      badge: 'Auto-Approved',
      icon: HandHeart,
    },
    {
      id: 'NGO',
      title: t('roleNgo'),
      desc: t('roleNgoDesc'),
      badge: 'Admin Review',
      icon: Building2,
    },
    {
      id: 'VOLUNTEER',
      title: t('roleVolunteer'),
      desc: t('roleVolunteerDesc'),
      badge: 'Admin Review',
      icon: Truck,
    },
    ...(isAuthorizedAdmin
      ? [
          {
            id: 'ADMIN' as UserRole,
            title: t('roleAdmin'),
            desc: t('roleAdminDesc'),
            badge: 'Verified Email',
            icon: ShieldAlert,
          },
        ]
      : []),
  ];

  const detectLocation = () => {
    if (!navigator.geolocation) {
      showToast('Geolocation not supported in this browser.', 'error');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        showToast('GPS location captured.');
      },
      () => showToast('Unable to detect GPS. You can still enter your city.', 'info')
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!displayName.trim()) {
      setFormError('Please enter your full name to continue.');
      showToast('Please enter your name.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await completeOnboarding({
        role,
        displayName,
        organizationName,
        phone,
        address,
        city,
        serviceRadiusKm,
        location,
      });
      showToast(`Welcome to AaharaSetu as ${role}!`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Onboarding failed. Please try again.';
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F8F5] dark:bg-[#07100B] py-10 px-4">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <Logo size={38} withWordmark />
          <button
            type="button"
            onClick={signOut}
            className="text-xs font-semibold text-[#114B29] dark:text-[#34D399] hover:underline"
          >
            {t('signOut')}
          </button>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          className="surface-card p-6 sm:p-8 space-y-6"
        >
          <div>
            <span className="font-mono text-[11px] uppercase tracking-widest text-[#10B981] font-bold">
              Signed in as {firebaseUser?.email}
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#072916] dark:text-white mt-1">
              {t('onboardingTitle')}
            </h1>
            <p className="text-sm text-[#1A683B]/80 dark:text-[#D6F7E8]/70 mt-1">
              {t('onboardingSub')}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {roles.map((item) => {
                const Icon = item.icon;
                const active = role === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setRole(item.id)}
                    className={`text-left p-4 rounded-2xl border-2 transition-all space-y-2 ${
                      active
                        ? 'border-[#114B29] bg-[#D6F7E8]/45 dark:border-[#10B981] dark:bg-[#10B981]/12'
                        : 'border-[#DCE8E0] bg-white hover:border-[#10B981]/50 dark:border-[#284634] dark:bg-[#07100B]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="w-9 h-9 rounded-xl bg-[#114B29] text-[#34D399] flex items-center justify-center">
                        <Icon className="w-4.5 h-4.5" />
                      </div>
                      <span
                        className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full ${
                          item.badge === 'Auto-Approved' || item.badge === 'Verified Email'
                            ? 'bg-[#D6F7E8] text-[#072916] dark:bg-[#10B981]/25 dark:text-[#34D399]'
                            : 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300'
                        }`}
                      >
                        {item.badge}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="font-display font-bold text-[#072916] dark:text-white">
                        {item.title}
                      </span>
                      {active && <CheckCircle2 className="w-4 h-4 text-[#10B981]" />}
                    </div>
                    <p className="text-xs text-[#1A683B]/75 dark:text-[#D6F7E8]/65 leading-relaxed">
                      {item.desc}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#DCE8E0] dark:border-[#284634]">
              <label className="space-y-1.5 text-xs font-semibold text-[#114B29] dark:text-[#D6F7E8]">
                Full Name *
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634] text-[#072916] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#10B981]/40"
                />
              </label>
              <label className="space-y-1.5 text-xs font-semibold text-[#114B29] dark:text-[#D6F7E8]">
                Organization / Kitchen (Optional)
                <input
                  type="text"
                  value={organizationName}
                  onChange={(e) => setOrganizationName(e.target.value)}
                  placeholder="e.g., Green Leaf Kitchen / Hope Shelter"
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634] text-[#072916] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#10B981]/40"
                />
              </label>
              <label className="space-y-1.5 text-xs font-semibold text-[#114B29] dark:text-[#D6F7E8]">
                Phone Number
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98XXXXXXXX"
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634] text-[#072916] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#10B981]/40"
                />
              </label>
              <label className="space-y-1.5 text-xs font-semibold text-[#114B29] dark:text-[#D6F7E8]">
                City
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Bengaluru / Mumbai / Delhi"
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634] text-[#072916] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#10B981]/40"
                />
              </label>
              <label className="sm:col-span-2 space-y-1.5 text-xs font-semibold text-[#114B29] dark:text-[#D6F7E8]">
                Street Address
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Building, street, landmark"
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634] text-[#072916] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#10B981]/40"
                />
              </label>
              <label className="space-y-1.5 text-xs font-semibold text-[#114B29] dark:text-[#D6F7E8]">
                Service Radius ({serviceRadiusKm} km)
                <input
                  type="range"
                  min={2}
                  max={50}
                  value={serviceRadiusKm}
                  onChange={(e) => setServiceRadiusKm(Number(e.target.value))}
                  className="w-full accent-[#10B981]"
                />
              </label>
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={detectLocation}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE8E0] dark:border-[#284634] text-xs font-semibold text-[#114B29] dark:text-[#34D399] hover:border-[#10B981] flex items-center justify-center gap-2"
                >
                  <MapPin className="w-4 h-4" />
                  {location ? `GPS Set (${location.lat.toFixed(3)}, ${location.lng.toFixed(3)})` : 'Auto-Detect GPS Location'}
                </button>
              </div>
            </div>

            {formError && (
              <div
                role="alert"
                className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 px-4 py-3 text-xs font-medium text-red-800 dark:text-red-200"
              >
                {formError}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-12 rounded-2xl bg-[#114B29] hover:bg-[#1A683B] dark:bg-[#10B981] dark:hover:bg-[#34D399] text-white dark:text-[#072916] font-display font-bold text-sm transition-colors disabled:opacity-60"
            >
              {submitting ? 'Setting up account...' : t('continueLabel')}
            </button>
          </form>
        </motion.div>
      </div>
    </div>
  );
};
