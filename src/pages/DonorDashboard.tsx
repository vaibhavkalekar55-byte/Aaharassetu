import React, { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import {
  Award,
  ChevronDown,
  ChevronUp,
  Clock,
  Leaf,
  MapPin,
  Package,
  Plus,
  QrCode,
  ShieldCheck,
  Sparkles,
  Trash2,
  Utensils,
} from 'lucide-react';
import {
  DietaryType,
  DirectoryEntry,
  Donation,
  FoodCategory,
  GeoPoint,
  QrVerification,
  UserProfile,
} from '../types';
import {
  CO2_KG_PER_FOOD_KG,
  DEFAULT_CENTER,
  DIETARY_LABELS,
  FOOD_CATEGORIES,
  MEALS_PER_KG,
  getProgressPercent,
} from '../utils/constants';
import { cancelDonation, createDonation } from '../services/dataService';
import { KpiCard } from '../components/KpiCard';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { QrCodeModal } from '../components/QrCodeModal';
import { CertificateModal } from '../components/CertificateModal';
import { RescueTimeline } from '../components/RescueTimeline';
import { EmptyState } from '../components/EmptyState';
import { useToast } from '../components/Toast';
import { useLanguage } from '../contexts/LanguageContext';
import { formatKg, formatRemaining, isSafeImageUrl } from '../utils/format';

interface DonorDashboardProps {
  profile: UserProfile;
  donations: Donation[];
  directory: DirectoryEntry[];
  qrVerifications: QrVerification[];
  openCreateExternal: boolean;
  onCloseCreateExternal: () => void;
}

export const DonorDashboard: React.FC<DonorDashboardProps> = ({
  profile,
  donations,
  directory,
  qrVerifications,
  openCreateExternal,
  onCloseCreateExternal,
}) => {
  const { showToast } = useToast();
  const { t } = useLanguage();

  const [createOpen, setCreateOpen] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [qrDonation, setQrDonation] = useState<Donation | null>(null);
  const [certDonation, setCertDonation] = useState<Donation | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Donation | null>(null);
  const [busyCancel, setBusyCancel] = useState(false);

  // Create form state (3 sections)
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [category, setCategory] = useState<FoodCategory>('COOKED_MEALS');
  const [dietaryType, setDietaryType] = useState<DietaryType>('VEG');
  const [quantityKg, setQuantityKg] = useState('12');
  const [safeHours, setSafeHours] = useState('4');
  const [pickupAddress, setPickupAddress] = useState(profile.address || profile.city || '');
  const [pickupLocation, setPickupLocation] = useState<GeoPoint>(
    profile.location || DEFAULT_CENTER
  );
  const [gpsDetected, setGpsDetected] = useState(!!profile.location);
  const [isUrgent, setIsUrgent] = useState(false);
  const [isEmergency, setIsEmergency] = useState(false);
  const [creating, setCreating] = useState(false);

  const isCreateVisible = createOpen || openCreateExternal;
  const closeCreate = () => {
    setCreateOpen(false);
    onCloseCreateExternal();
  };

  const myDonations = useMemo(
    () => donations.filter((d) => d.donorId === profile.uid),
    [donations, profile.uid]
  );

  // Exclude cancelled & expired from impact metrics
  const validDonations = useMemo(
    () => myDonations.filter((d) => d.status !== 'CANCELLED' && d.status !== 'EXPIRED'),
    [myDonations]
  );

  const totalKg = validDonations.reduce((s, d) => s + d.quantityKg, 0);
  const totalMeals = validDonations.reduce((s, d) => s + d.estimatedMeals, 0);
  const activeCount = validDonations.filter((d) => d.status !== 'DISTRIBUTED').length;
  const qrConfirmed = validDonations.filter((d) => d.deliveryQrVerified).length;

  const weeklyData = useMemo(() => {
    const days: { label: string; meals: number; key: string }[] = [];
    for (let i = 6; i >= 0; i--) {
      const dt = new Date();
      dt.setHours(0, 0, 0, 0);
      dt.setDate(dt.getDate() - i);
      const key = dt.toISOString().slice(0, 10);
      days.push({
        label: dt.toLocaleDateString(undefined, { weekday: 'short' }),
        meals: 0,
        key,
      });
    }
    validDonations.forEach((d) => {
      const key = new Date(d.createdAt).toISOString().slice(0, 10);
      const bucket = days.find((b) => b.key === key);
      if (bucket) bucket.meals += d.estimatedMeals;
    });
    return days;
  }, [validDonations]);

  const detectGps = () => {
    if (!navigator.geolocation) {
      showToast('Browser geolocation unavailable.', 'error');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPickupLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setGpsDetected(true);
        showToast('Pickup GPS coordinates captured.');
      },
      () => showToast('GPS permission denied. Using fallback city coordinates.', 'info')
    );
  };

  const handlePhotoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 400 * 1024) {
      showToast('Please select an image under 400 KB or paste an HTTPS URL.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setPhotoUrl(String(reader.result));
    reader.readAsDataURL(file);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Number(quantityKg);
    const hrs = Number(safeHours);
    if (!title.trim()) {
      showToast('Please enter a food batch title.', 'error');
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      showToast('Quantity (kg) must be a positive number.', 'error');
      return;
    }
    if (!Number.isFinite(hrs) || hrs <= 0) {
      showToast('Safe window hours must be positive.', 'error');
      return;
    }
    if (!pickupAddress.trim()) {
      showToast('Please enter a pickup address.', 'error');
      return;
    }
    if (photoUrl.trim() && !isSafeImageUrl(photoUrl)) {
      showToast('Photo URL must be a valid https:// URL or uploaded image.', 'error');
      return;
    }

    setCreating(true);
    try {
      await createDonation(
        {
          donor: profile,
          title,
          description,
          category,
          dietaryType,
          quantityKg: qty,
          photoUrl: photoUrl.trim() || undefined,
          pickupAddress,
          pickupLocation,
          safeUntil: Date.now() + hrs * 3600 * 1000,
          isUrgent,
          isEmergency,
        },
        directory
      );
      setTitle('');
      setDescription('');
      setPhotoUrl('');
      setQuantityKg('12');
      setSafeHours('4');
      setIsUrgent(false);
      setIsEmergency(false);
      closeCreate();
      showToast('Donation published! Nearest verified NGOs have been notified.');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to create donation.', 'error');
    } finally {
      setCreating(false);
    }
  };

  const confirmCancel = async () => {
    if (!cancelTarget) return;
    setBusyCancel(true);
    try {
      await cancelDonation(cancelTarget);
      showToast('Batch cancelled.');
      setCancelTarget(null);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Could not cancel batch.', 'error');
    } finally {
      setBusyCancel(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-3xl p-6 sm:p-7 bg-gradient-to-br from-[#072916] via-[#114B29] to-[#1A683B] text-white flex flex-wrap items-center justify-between gap-4 shadow-lg">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-widest text-[#34D399]">
            <Sparkles className="w-3.5 h-3.5" />
            Donor Mission Console
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold mt-1">
            Welcome, {profile.organizationName || profile.displayName}
          </h1>
          <p className="text-xs sm:text-sm text-[#D6F7E8]/80 mt-1">
            Post surplus batches, track single-use QR pickups, and download impact certificates.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="px-5 py-3 rounded-2xl bg-[#10B981] hover:bg-[#34D399] text-[#072916] font-display font-bold text-sm shadow-lg inline-flex items-center gap-2 transition-colors"
        >
          <Plus className="w-4.5 h-4.5" />
          {t('createDonation')}
        </button>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          index={0}
          label="Total Food Rescued"
          value={`${formatKg(totalKg)} kg`}
          sublabel={`≈ ${formatKg(totalKg * CO2_KG_PER_FOOD_KG)} kg CO₂e offset`}
          icon={Leaf}
          accent="emerald"
        />
        <KpiCard
          index={1}
          label="Meals Saved"
          value={totalMeals}
          sublabel="Excludes cancelled & expired"
          icon={Utensils}
          accent="forest"
        />
        <KpiCard
          index={2}
          label="Active Batches"
          value={activeCount}
          sublabel="In rescue pipeline"
          icon={Package}
          accent="amber"
        />
        <KpiCard
          index={3}
          label="QR-Confirmed Deliveries"
          value={qrConfirmed}
          sublabel="Single-use token verified"
          icon={ShieldCheck}
          accent="saffron"
        />
      </div>

      {/* Weekly Meals Bar Chart */}
      <section className="surface-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="font-display text-base font-bold text-[#072916] dark:text-white">
              Weekly Meals Saved
            </h2>
            <p className="text-xs text-[#1A683B]/75 dark:text-[#D6F7E8]/65">
              Rolling 7-day rescued meal volume
            </p>
          </div>
          <span className="font-mono text-xs font-semibold text-[#10B981]">
            {totalMeals} meals total
          </span>
        </div>
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={weeklyData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(16,185,129,0.14)" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#1A683B' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: '#1A683B' }} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip
                contentStyle={{
                  background: '#072916',
                  border: '1px solid #284634',
                  borderRadius: 12,
                  color: '#D6F7E8',
                  fontSize: 12,
                }}
              />
              <Bar dataKey="meals" fill="#10B981" radius={[8, 8, 0, 0]} maxBarSize={44} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Donations List */}
      <section className="space-y-4">
        <h2 className="font-display text-lg font-bold text-[#072916] dark:text-white">
          Your Food Batches ({myDonations.length})
        </h2>

        {myDonations.length === 0 ? (
          <EmptyState
            icon={Package}
            title="No food batches yet"
            description="Create your first surplus batch and up to 5 nearest verified NGOs will be alerted immediately."
            action={
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="px-4 py-2 rounded-xl bg-[#114B29] text-white dark:bg-[#10B981] dark:text-[#072916] text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                {t('createDonation')}
              </button>
            }
          />
        ) : (
          <div className="space-y-4">
            {myDonations.map((d) => {
              const expanded = expandedId === d.id;
              const rem = formatRemaining(d.safeUntil);
              const pct = getProgressPercent(d.status);
              const canCancel = ['AVAILABLE', 'ACCEPTED', 'VOLUNTEER_ASSIGNED', 'PICKUP_IN_PROGRESS'].includes(d.status);
              const dietMeta = DIETARY_LABELS[d.dietaryType];

              return (
                <article key={d.id} className="surface-card p-5 transition-all">
                  <div className="flex flex-col sm:flex-row gap-4">
                    {isSafeImageUrl(d.photoUrl) ? (
                      <img
                        src={d.photoUrl}
                        alt={d.title}
                        className="w-full sm:w-28 h-28 rounded-2xl object-cover border border-[#DCE8E0] dark:border-[#284634] shrink-0"
                      />
                    ) : (
                      <div className="w-full sm:w-28 h-28 rounded-2xl bg-[#D6F7E8]/55 dark:bg-[#072315] border border-[#DCE8E0] dark:border-[#284634] flex items-center justify-center shrink-0 text-[#114B29] dark:text-[#34D399]">
                        <Utensils className="w-8 h-8" />
                      </div>
                    )}

                    <div className="flex-1 min-w-0 space-y-2.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <StatusBadge status={d.status} />
                            <span
                              className="px-2 py-0.5 rounded-full text-[10px] font-bold border border-current/20"
                              style={{ color: dietMeta?.color || '#10B981' }}
                            >
                              {dietMeta?.label || d.dietaryType}
                            </span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634] text-[#114B29] dark:text-[#D6F7E8]">
                              {FOOD_CATEGORIES.find((c) => c.id === d.category)?.label || d.category}
                            </span>
                            {(d.isEmergency || d.isUrgent) && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#EA580C] text-white">
                                {d.isEmergency ? 'EMERGENCY' : 'URGENT'}
                              </span>
                            )}
                          </div>
                          <h3 className="font-display text-lg font-bold text-[#072916] dark:text-white truncate">
                            {d.title}
                          </h3>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-display text-lg font-extrabold text-[#114B29] dark:text-[#34D399] tabular-nums">
                            {formatKg(d.quantityKg)} kg
                          </div>
                          <div className="font-mono text-[10px] text-[#1A683B]/75 dark:text-[#D6F7E8]/65">
                            ~{d.estimatedMeals} meals
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#1A683B]/80 dark:text-[#D6F7E8]/70">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5" />
                          {d.pickupAddress}
                        </span>
                        <span className={`inline-flex items-center gap-1 font-mono ${rem.isCritical ? 'text-[#EA580C] font-bold' : ''}`}>
                          <Clock className="w-3.5 h-3.5" />
                          {rem.label}
                        </span>
                      </div>

                      {/* Mini Progress Bar */}
                      <div className="w-full h-1.5 rounded-full bg-[#DCE8E0] dark:bg-[#284634] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            d.status === 'CANCELLED' || d.status === 'EXPIRED'
                              ? 'bg-red-500'
                              : 'bg-gradient-to-r from-[#114B29] to-[#10B981]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      {/* Action Buttons */}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {d.status !== 'CANCELLED' && d.status !== 'EXPIRED' && (
                          <button
                            type="button"
                            onClick={() => setQrDonation(d)}
                            className="px-3 py-1.5 rounded-xl bg-[#D6F7E8] text-[#072916] dark:bg-[#10B981]/20 dark:text-[#34D399] text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-90"
                          >
                            <QrCode className="w-3.5 h-3.5" />
                            QR Codes
                          </button>
                        )}
                        {['DELIVERED', 'DISTRIBUTED'].includes(d.status) && (
                          <button
                            type="button"
                            onClick={() => setCertDonation(d)}
                            className="px-3 py-1.5 rounded-xl bg-[#114B29] text-white dark:bg-[#10B981] dark:text-[#072916] text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-90"
                          >
                            <Award className="w-3.5 h-3.5" />
                            Certificate
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setExpandedId(expanded ? null : d.id)}
                          className="px-3 py-1.5 rounded-xl border border-[#DCE8E0] dark:border-[#284634] text-xs font-semibold text-[#114B29] dark:text-[#D6F7E8] inline-flex items-center gap-1 hover:border-[#10B981]"
                        >
                          {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          {expanded ? 'Hide Timeline' : 'Rescue Timeline'}
                        </button>
                        {canCancel && (
                          <button
                            type="button"
                            onClick={() => setCancelTarget(d)}
                            className="ml-auto px-3 py-1.5 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40 inline-flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Cancel
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {expanded && <RescueTimeline donation={d} verifications={qrVerifications} />}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 3-Section Create Donation Modal */}
      <Modal
        open={isCreateVisible}
        onClose={closeCreate}
        title="Create Food Rescue Batch"
        subtitle="3 quick sections · Automatically notifies up to 5 nearest verified NGOs"
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleCreate} className="space-y-6">
          {/* Section 1: Photo & Basics */}
          <div className="space-y-3">
            <div className="text-[11px] font-mono font-bold uppercase tracking-widest text-[#10B981]">
              01 · Photo & Basics
            </div>
            <label className="block space-y-1 text-xs font-semibold text-[#114B29] dark:text-[#D6F7E8]">
              Batch Title *
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Fresh Vegetable Pulao & Raita"
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634] text-[#072916] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#10B981]/40"
              />
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 text-xs font-semibold text-[#114B29] dark:text-[#D6F7E8]">
                Category
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as FoodCategory)}
                  className="w-full px-3 py-2.5 rounded-xl text-sm bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634] text-[#072916] dark:text-white"
                >
                  {FOOD_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-xs font-semibold text-[#114B29] dark:text-[#D6F7E8]">
                Dietary Type
                <select
                  value={dietaryType}
                  onChange={(e) => setDietaryType(e.target.value as DietaryType)}
                  className="w-full px-3 py-2.5 rounded-xl text-sm bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634] text-[#072916] dark:text-white"
                >
                  <option value="VEG">Vegetarian</option>
                  <option value="VEGAN">Vegan</option>
                  <option value="JAIN">Jain</option>
                  <option value="NON_VEG">Non-Vegetarian</option>
                </select>
              </label>
            </div>
            <label className="block space-y-1 text-xs font-semibold text-[#114B29] dark:text-[#D6F7E8]">
              Description / Allergen Notes
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Packaging type, storage temp, allergens..."
                className="w-full px-3.5 py-2 rounded-xl text-sm bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634] text-[#072916] dark:text-white resize-none"
              />
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="url"
                value={photoUrl.startsWith('data:') ? '' : photoUrl}
                onChange={(e) => setPhotoUrl(e.target.value)}
                placeholder="Optional photo URL (https://...)"
                className="flex-1 min-w-[180px] px-3 py-2 rounded-xl text-xs bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634] text-[#072916] dark:text-white"
              />
              <label className="px-3 py-2 rounded-xl border border-[#DCE8E0] dark:border-[#284634] text-xs font-semibold text-[#114B29] dark:text-[#34D399] cursor-pointer hover:border-[#10B981]">
                Upload Photo
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handlePhotoFile} className="sr-only" />
              </label>
            </div>
          </div>

          {/* Section 2: Quantity & Safe Window */}
          <div className="space-y-3 pt-4 border-t border-[#DCE8E0] dark:border-[#284634]">
            <div className="text-[11px] font-mono font-bold uppercase tracking-widest text-[#10B981]">
              02 · Quantity & Safe Window
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 text-xs font-semibold text-[#114B29] dark:text-[#D6F7E8]">
                Weight (kg) * — ~{Math.max(0, Math.round(Number(quantityKg || 0) * MEALS_PER_KG))} meals
                <input
                  type="number"
                  required
                  min={0.5}
                  step={0.5}
                  value={quantityKg}
                  onChange={(e) => setQuantityKg(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl font-mono text-sm bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634] text-[#072916] dark:text-white"
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-[#114B29] dark:text-[#D6F7E8]">
                Safe to Consume For (hours) *
                <input
                  type="number"
                  required
                  min={0.5}
                  step={0.5}
                  value={safeHours}
                  onChange={(e) => setSafeHours(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl font-mono text-sm bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634] text-[#072916] dark:text-white"
                />
              </label>
            </div>
          </div>

          {/* Section 3: Pickup Address & Emergency */}
          <div className="space-y-3 pt-4 border-t border-[#DCE8E0] dark:border-[#284634]">
            <div className="text-[11px] font-mono font-bold uppercase tracking-widest text-[#10B981]">
              03 · Pickup Address & Priority
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                required
                value={pickupAddress}
                onChange={(e) => setPickupAddress(e.target.value)}
                placeholder="Full pickup address & landmark"
                className="flex-1 px-3.5 py-2.5 rounded-xl text-sm bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634] text-[#072916] dark:text-white"
              />
              <button
                type="button"
                onClick={detectGps}
                className="px-3.5 py-2.5 rounded-xl border border-[#DCE8E0] dark:border-[#284634] text-xs font-semibold text-[#114B29] dark:text-[#34D399] hover:border-[#10B981] inline-flex items-center justify-center gap-1.5 shrink-0"
              >
                <MapPin className="w-4 h-4" />
                {gpsDetected ? 'GPS Locked' : 'Auto-Detect'}
              </button>
            </div>
            <div className="flex flex-wrap gap-3">
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634] text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={isUrgent}
                  onChange={(e) => setIsUrgent(e.target.checked)}
                  className="accent-[#F59E0B]"
                />
                Mark Urgent Pickup
              </label>
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-orange-50 dark:bg-orange-950/35 border border-[#EA580C]/30 text-xs font-semibold text-[#EA580C] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isEmergency}
                  onChange={(e) => setIsEmergency(e.target.checked)}
                  className="accent-[#EA580C]"
                />
                Emergency Alert (High Priority)
              </label>
            </div>
          </div>

          <button
            type="submit"
            disabled={creating}
            className="w-full h-12 rounded-2xl bg-[#114B29] hover:bg-[#1A683B] dark:bg-[#10B981] dark:hover:bg-[#34D399] text-white dark:text-[#072916] font-display font-bold text-sm transition-colors disabled:opacity-60"
          >
            {creating ? 'Publishing & Notifying NGOs...' : 'Publish Food Batch'}
          </button>
        </form>
      </Modal>

      <QrCodeModal donation={qrDonation} onClose={() => setQrDonation(null)} />
      <CertificateModal donation={certDonation} onClose={() => setCertDonation(null)} />
      <ConfirmDialog
        open={!!cancelTarget}
        onClose={() => setCancelTarget(null)}
        onConfirm={() => void confirmCancel()}
        title="Cancel Food Batch?"
        description={`Are you sure you want to cancel "${cancelTarget?.title}"? Terminal status cannot be undone.`}
        confirmLabel="Cancel Batch"
        danger
        loading={busyCancel}
      />
    </div>
  );
};
