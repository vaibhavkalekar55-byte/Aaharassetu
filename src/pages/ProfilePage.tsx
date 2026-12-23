import React, { useState } from 'react';
import {
  CheckCircle2,
  LogOut,
  MapPin,
  MessageSquareWarning,
  Save,
  ShieldCheck,
} from 'lucide-react';
import { Complaint, UserProfile } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useToast } from '../components/Toast';
import { LanguageSelector } from '../components/LanguageSelector';
import { VerificationBadge } from '../components/StatusBadge';
import { submitComplaint } from '../services/dataService';
import { formatDateTime } from '../utils/format';

interface ProfilePageProps {
  profile: UserProfile;
  complaints: Complaint[];
}

export const ProfilePage: React.FC<ProfilePageProps> = ({ profile, complaints }) => {
  const { updateProfileFields, syncLanguage, signOut } = useAuth();
  const { language, t } = useLanguage();
  const { showToast } = useToast();

  const [displayName, setDisplayName] = useState(profile.displayName);
  const [organizationName, setOrganizationName] = useState(profile.organizationName || '');
  const [phone, setPhone] = useState(profile.phone || '');
  const [city, setCity] = useState(profile.city || '');
  const [address, setAddress] = useState(profile.address || '');
  const [serviceRadiusKm, setServiceRadiusKm] = useState(profile.serviceRadiusKm);
  const [gpsSharingEnabled, setGpsSharingEnabled] = useState(profile.gpsSharingEnabled);
  const [saving, setSaving] = useState(false);

  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState<Complaint['category']>('OTHER');
  const [donationId, setDonationId] = useState('');
  const [description, setDescription] = useState('');
  const [submittingIssue, setSubmittingIssue] = useState(false);

  const myComplaints = complaints.filter((c) => c.reporterId === profile.uid);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfileFields({
        displayName: displayName.trim() || profile.displayName,
        organizationName: organizationName.trim(),
        phone: phone.trim(),
        city: city.trim(),
        address: address.trim(),
        serviceRadiusKm,
        gpsSharingEnabled,
      });
      showToast('Profile settings saved.');
    } catch {
      showToast('Could not update profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const captureGps = () => {
    if (!navigator.geolocation) {
      showToast('Geolocation not available.', 'error');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        await updateProfileFields({
          location: { lat: pos.coords.latitude, lng: pos.coords.longitude },
        });
        showToast('Saved current GPS coordinates.');
      },
      () => showToast('GPS permission denied.', 'error')
    );
  };

  const handleComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !description.trim()) {
      showToast('Please enter a subject and description.', 'error');
      return;
    }
    setSubmittingIssue(true);
    try {
      await submitComplaint({
        reporter: profile,
        subject,
        category,
        description,
        donationId,
      });
      setSubject('');
      setDescription('');
      setDonationId('');
      showToast('Issue submitted. Admin will review shortly.');
    } catch {
      showToast('Failed to submit issue.', 'error');
    } finally {
      setSubmittingIssue(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Gradient Identity Header */}
      <div className="rounded-3xl p-6 sm:p-8 bg-gradient-to-br from-[#072916] via-[#114B29] to-[#1A683B] text-white shadow-lg flex flex-wrap items-center justify-between gap-5">
        <div className="flex items-center gap-4 min-w-0">
          {profile.photoURL ? (
            <img
              src={profile.photoURL}
              alt={profile.displayName}
              className="w-16 h-16 rounded-2xl object-cover border-2 border-[#34D399]/60"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="w-16 h-16 rounded-2xl bg-[#10B981]/25 border border-[#34D399]/50 flex items-center justify-center font-display text-2xl font-extrabold">
              {profile.displayName.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-display text-2xl font-extrabold truncate">
                {profile.displayName}
              </h1>
              {profile.verificationStatus === 'APPROVED' && (
                <ShieldCheck className="w-5 h-5 text-[#34D399]" />
              )}
            </div>
            <p className="text-xs font-mono text-[#D6F7E8]/80 truncate">{profile.email}</p>
            <div className="flex items-center gap-2 mt-2">
              <span className="px-2.5 py-0.5 rounded-full bg-white/15 font-mono text-[10px] font-bold uppercase tracking-wider">
                {profile.role}
              </span>
              <VerificationBadge status={profile.verificationStatus} />
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={signOut}
          className="px-4 py-2.5 rounded-xl bg-white/12 hover:bg-red-500/80 border border-white/20 text-xs font-bold inline-flex items-center gap-2 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          {t('signOut')}
        </button>
      </div>

      {/* 7-Language Chip Picker */}
      <section className="surface-card p-6 space-y-3">
        <h2 className="font-display text-base font-bold text-[#072916] dark:text-white">
          Language Preference (7 Indian Languages)
        </h2>
        <LanguageSelector value={language} onChange={(l) => void syncLanguage(l)} variant="chips" />
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Editable Profile Form */}
        <form onSubmit={handleSave} className="surface-card p-6 space-y-4">
          <h2 className="font-display text-base font-bold text-[#072916] dark:text-white">
            Organization & Privacy Settings
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="space-y-1 text-xs font-semibold text-[#114B29] dark:text-[#D6F7E8]">
              Full Name
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl text-sm bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634] text-[#072916] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#10B981]/40"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-[#114B29] dark:text-[#D6F7E8]">
              Organization Name
              <input
                type="text"
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl text-sm bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634] text-[#072916] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#10B981]/40"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-[#114B29] dark:text-[#D6F7E8]">
              Phone
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl text-sm bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634] text-[#072916] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#10B981]/40"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-[#114B29] dark:text-[#D6F7E8]">
              City
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl text-sm bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634] text-[#072916] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#10B981]/40"
              />
            </label>
            <label className="sm:col-span-2 space-y-1 text-xs font-semibold text-[#114B29] dark:text-[#D6F7E8]">
              Address
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl text-sm bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634] text-[#072916] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#10B981]/40"
              />
            </label>
            <label className="sm:col-span-2 space-y-1 text-xs font-semibold text-[#114B29] dark:text-[#D6F7E8]">
              Service Radius: <span className="font-mono">{serviceRadiusKm} km</span>
              <input
                type="range"
                min={2}
                max={60}
                value={serviceRadiusKm}
                onChange={(e) => setServiceRadiusKm(Number(e.target.value))}
                className="w-full accent-[#10B981]"
              />
            </label>
          </div>

          <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634] cursor-pointer">
            <div>
              <div className="text-xs font-bold text-[#072916] dark:text-white">
                Privacy-Safe GPS Sharing
              </div>
              <div className="text-[11px] text-[#1A683B]/75 dark:text-[#D6F7E8]/65">
                Share coarse location only during active rescue missions.
              </div>
            </div>
            <input
              type="checkbox"
              checked={gpsSharingEnabled}
              onChange={(e) => setGpsSharingEnabled(e.target.checked)}
              className="w-4.5 h-4.5 accent-[#10B981]"
            />
          </label>

          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              onClick={captureGps}
              className="px-3.5 py-2.5 rounded-xl border border-[#DCE8E0] dark:border-[#284634] text-xs font-semibold text-[#114B29] dark:text-[#34D399] hover:border-[#10B981] inline-flex items-center gap-1.5"
            >
              <MapPin className="w-4 h-4" />
              Update GPS Beacon
            </button>
            <button
              type="submit"
              disabled={saving}
              className="ml-auto px-5 py-2.5 rounded-xl bg-[#114B29] text-white dark:bg-[#10B981] dark:text-[#072916] text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-90 disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : t('saveSettings')}
            </button>
          </div>
        </form>

        {/* Submit Complaint / Issue Form */}
        <form onSubmit={handleComplaint} className="surface-card p-6 space-y-4">
          <div className="flex items-center gap-2">
            <MessageSquareWarning className="w-4.5 h-4.5 text-[#EA580C]" />
            <h2 className="font-display text-base font-bold text-[#072916] dark:text-white">
              {t('reportIssue')}
            </h2>
          </div>
          <label className="block space-y-1 text-xs font-semibold text-[#114B29] dark:text-[#D6F7E8]">
            Subject *
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Brief summary of the issue"
              className="w-full px-3 py-2.5 rounded-xl text-sm bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634] text-[#072916] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#10B981]/40"
            />
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs font-semibold text-[#114B29] dark:text-[#D6F7E8]">
              Category
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as Complaint['category'])}
                className="w-full px-3 py-2.5 rounded-xl text-sm bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634] text-[#072916] dark:text-white"
              >
                <option value="FOOD_QUALITY">Food Quality</option>
                <option value="PICKUP_DELAY">Pickup Delay</option>
                <option value="QR_ISSUE">QR Verification</option>
                <option value="ACCOUNT">Account / Approval</option>
                <option value="OTHER">Other</option>
              </select>
            </label>
            <label className="space-y-1 text-xs font-semibold text-[#114B29] dark:text-[#D6F7E8]">
              Batch ID (optional)
              <input
                type="text"
                value={donationId}
                onChange={(e) => setDonationId(e.target.value)}
                placeholder="Donation ID"
                className="w-full px-3 py-2.5 rounded-xl font-mono text-xs bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634] text-[#072916] dark:text-white"
              />
            </label>
          </div>
          <label className="block space-y-1 text-xs font-semibold text-[#114B29] dark:text-[#D6F7E8]">
            Description *
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explain what happened so an admin can investigate..."
              className="w-full px-3 py-2.5 rounded-xl text-sm bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634] text-[#072916] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#10B981]/40 resize-none"
            />
          </label>
          <button
            type="submit"
            disabled={submittingIssue}
            className="w-full py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#c2410c] text-white text-xs font-bold transition-colors disabled:opacity-60"
          >
            {submittingIssue ? 'Submitting...' : t('reportIssue')}
          </button>
        </form>
      </div>

      {/* My Reported Issues History */}
      <section className="surface-card p-6 space-y-4">
        <h2 className="font-display text-base font-bold text-[#072916] dark:text-white">
          {t('myIssues')} ({myComplaints.length})
        </h2>
        {myComplaints.length === 0 ? (
          <p className="text-xs text-[#1A683B]/75 dark:text-[#D6F7E8]/65">
            No reported issues yet. If you encounter any delay or safety concern, submit a ticket above.
          </p>
        ) : (
          <div className="space-y-3">
            {myComplaints.map((c) => (
              <div
                key={c.id}
                className="rounded-xl p-4 bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634] space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-display font-bold text-sm text-[#072916] dark:text-white">
                    {c.subject}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                      c.status === 'RESOLVED'
                        ? 'bg-[#D6F7E8] text-[#072916] dark:bg-[#10B981]/25 dark:text-[#34D399]'
                        : c.status === 'INVESTIGATING'
                        ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300'
                        : 'bg-orange-100 text-[#EA580C] dark:bg-orange-950/60 dark:text-orange-300'
                    }`}
                  >
                    {c.status}
                  </span>
                </div>
                <p className="text-xs text-[#0B1F14]/75 dark:text-[#D6F7E8]/75">{c.description}</p>
                {c.resolutionNote && (
                  <div className="rounded-lg bg-[#D6F7E8]/55 dark:bg-[#10B981]/10 px-3 py-2 text-xs text-[#072916] dark:text-[#D6F7E8] flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981] mt-0.5 shrink-0" />
                    <span>
                      <strong>Admin Resolution:</strong> {c.resolutionNote}
                    </span>
                  </div>
                )}
                <div className="font-mono text-[10px] text-[#1A683B]/65 dark:text-[#D6F7E8]/55">
                  {c.category} · {formatDateTime(c.createdAt)}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
