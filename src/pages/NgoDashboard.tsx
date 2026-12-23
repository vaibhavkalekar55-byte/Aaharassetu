import React, { useMemo, useState } from 'react';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import {
  Building2,
  CheckCircle2,
  Clock,
  MapPin,
  Package,
  QrCode,
  Search,
  ShieldAlert,
  Truck,
  Undo2,
  Users,
} from 'lucide-react';
import {
  DirectoryEntry,
  DistributionRecord,
  Donation,
  PlatformConfig,
  UserProfile,
} from '../types';
import {
  CATEGORY_COLOR_MAP,
  DIETARY_LABELS,
  FOOD_CATEGORIES,
} from '../utils/constants';
import { computeSmartMatchScore } from '../utils/geo';
import {
  acceptDonation,
  assignVolunteer,
  logDistributionProof,
  releaseDonation,
  verifyQrCode,
} from '../services/dataService';
import { KpiCard } from '../components/KpiCard';
import { StatusBadge, VerificationBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { QrScannerModal } from '../components/QrScannerModal';
import { EmptyState } from '../components/EmptyState';
import { useToast } from '../components/Toast';
import { useLanguage } from '../contexts/LanguageContext';
import { formatDateTime, formatKg, formatRemaining } from '../utils/format';

interface NgoDashboardProps {
  profile: UserProfile;
  donations: Donation[];
  directory: DirectoryEntry[];
  distributions: DistributionRecord[];
  platformConfig: PlatformConfig;
}

export const NgoDashboard: React.FC<NgoDashboardProps> = ({
  profile,
  donations,
  directory,
  distributions,
  platformConfig,
}) => {
  const { showToast } = useToast();
  const { t } = useLanguage();

  const [search, setSearch] = useState('');
  const [dietFilter, setDietFilter] = useState<string>('ALL');
  const [assignTarget, setAssignTarget] = useState<Donation | null>(null);
  const [releaseTarget, setReleaseTarget] = useState<Donation | null>(null);
  const [scanTarget, setScanTarget] = useState<Donation | null>(null);
  const [proofTarget, setProofTarget] = useState<Donation | null>(null);
  const [beneficiaries, setBeneficiaries] = useState('40');
  const [communityLoc, setCommunityLoc] = useState(profile.city || '');
  const [proofNotes, setProofNotes] = useState('');
  const [busy, setBusy] = useState(false);

  const isApproved = profile.verificationStatus === 'APPROVED';

  const availableRanked = useMemo(() => {
    const now = Date.now();
    return donations
      .filter((d) => d.status === 'AVAILABLE' && d.safeUntil > now)
      .filter((d) => (dietFilter === 'ALL' ? true : d.dietaryType === dietFilter))
      .filter((d) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return (
          d.title.toLowerCase().includes(q) ||
          d.pickupAddress.toLowerCase().includes(q) ||
          d.donorName.toLowerCase().includes(q)
        );
      })
      .map((donation) => ({
        donation,
        ...computeSmartMatchScore(donation, profile.location, platformConfig.maxRadiusKm),
      }))
      .sort((a, b) => b.score - a.score);
  }, [donations, dietFilter, search, profile.location, platformConfig.maxRadiusKm]);

  const managed = useMemo(
    () =>
      donations.filter(
        (d) =>
          d.acceptedByNgoId === profile.uid &&
          d.status !== 'CANCELLED' &&
          d.status !== 'EXPIRED'
      ),
    [donations, profile.uid]
  );

  const myDistributions = useMemo(
    () => distributions.filter((d) => d.ngoId === profile.uid),
    [distributions, profile.uid]
  );

  const mealsServed = myDistributions.reduce((s, d) => s + d.mealsServed, 0);
  const totalBeneficiaries = myDistributions.reduce((s, d) => s + d.beneficiariesCount, 0);

  const volunteers = useMemo(
    () =>
      directory
        .filter((d) => d.role === 'VOLUNTEER')
        .sort((a, b) => Number(b.isOnline) - Number(a.isOnline)),
    [directory]
  );

  const categoryData = useMemo(() => {
    const totals: Record<string, number> = {};
    managed.forEach((d) => {
      totals[d.category] = (totals[d.category] || 0) + d.quantityKg;
    });
    return FOOD_CATEGORIES.filter((c) => totals[c.id] > 0).map((c) => ({
      name: c.label,
      value: Number(totals[c.id].toFixed(1)),
      color: CATEGORY_COLOR_MAP[c.id],
    }));
  }, [managed]);

  const handleAccept = async (d: Donation) => {
    setBusy(true);
    try {
      await acceptDonation(d, profile);
      showToast(`Accepted "${d.title}". Assign a volunteer next!`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to accept donation.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleAssign = async (vol: DirectoryEntry) => {
    if (!assignTarget) return;
    setBusy(true);
    try {
      await assignVolunteer(assignTarget, vol);
      showToast(`Assigned ${vol.displayName}.`);
      setAssignTarget(null);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to assign volunteer.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleRelease = async () => {
    if (!releaseTarget) return;
    setBusy(true);
    try {
      await releaseDonation(releaseTarget);
      showToast('Batch returned to available pool.');
      setReleaseTarget(null);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Release failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!proofTarget) return;
    setBusy(true);
    try {
      await logDistributionProof(
        proofTarget,
        profile,
        Number(beneficiaries),
        communityLoc,
        proofNotes
      );
      showToast('Distribution proof logged! Impact counters updated atomically.');
      setProofTarget(null);
      setProofNotes('');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Could not log distribution.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header with Verification Status */}
      <div className="rounded-3xl p-6 sm:p-7 bg-gradient-to-br from-[#072916] via-[#114B29] to-[#1A683B] text-white flex flex-wrap items-center justify-between gap-4 shadow-lg">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-widest text-[#34D399]">
              <Building2 className="w-3.5 h-3.5" />
              NGO Dispatch Hub
            </span>
            <VerificationBadge status={profile.verificationStatus} />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold mt-1">
            {profile.organizationName || profile.displayName}
          </h1>
          <p className="text-xs sm:text-sm text-[#D6F7E8]/80 mt-1">
            Smart-matched rescues ranked by distance, urgency, and meal yield.
          </p>
        </div>
        {!isApproved && (
          <div className="px-4 py-2.5 rounded-2xl bg-[#F59E0B]/20 border border-[#F59E0B]/40 text-[#FDE68A] text-xs font-bold inline-flex items-center gap-2">
            <ShieldAlert className="w-4 h-4" />
            {t('awaitingApproval')}
          </div>
        )}
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard index={0} label="Available Now" value={availableRanked.length} sublabel="Smart-ranked pool" icon={Package} accent="emerald" />
        <KpiCard index={1} label="Claimed Batches" value={managed.length} sublabel="Managed by your NGO" icon={Truck} accent="forest" />
        <KpiCard index={2} label="Meals Served" value={mealsServed} sublabel="Proof-backed total" icon={CheckCircle2} accent="amber" />
        <KpiCard index={3} label="Beneficiaries" value={totalBeneficiaries} sublabel="Lives nourished" icon={Users} accent="saffron" />
      </div>

      {/* Smart Match Available Pool */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold text-[#072916] dark:text-white">
            Smart Match Pool ({availableRanked.length})
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#1A683B]/70" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('searchPlaceholder')}
                className="pl-8 pr-3 py-2 rounded-xl text-xs bg-white dark:bg-[#0F1D15] border border-[#DCE8E0] dark:border-[#284634] text-[#072916] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#10B981]/40"
              />
            </div>
            <div className="flex gap-1 overflow-x-auto">
              {['ALL', 'VEG', 'VEGAN', 'JAIN', 'NON_VEG'].map((df) => (
                <button
                  key={df}
                  type="button"
                  onClick={() => setDietFilter(df)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors ${
                    dietFilter === df
                      ? 'bg-[#114B29] text-white border-[#114B29] dark:bg-[#10B981] dark:text-[#072916]'
                      : 'bg-white dark:bg-[#0F1D15] border-[#DCE8E0] dark:border-[#284634] text-[#114B29] dark:text-[#D6F7E8]'
                  }`}
                >
                  {df === 'ALL' ? 'All Diets' : DIETARY_LABELS[df]?.label || df}
                </button>
              ))}
            </div>
          </div>
        </div>

        {availableRanked.length === 0 ? (
          <EmptyState
            icon={Package}
            title="No matching batches available"
            description="When donors publish surplus food near your radius, smart-ranked cards will appear instantly."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {availableRanked.map(({ donation: d, score, distanceKm }) => {
              const rem = formatRemaining(d.safeUntil);
              return (
                <article key={d.id} className="surface-card p-5 flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#114B29] text-[#34D399] font-mono text-[10px] font-bold">
                          {score}% MATCH
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634] text-[10px] font-semibold">
                          {DIETARY_LABELS[d.dietaryType]?.label}
                        </span>
                        {d.isEmergency && (
                          <span className="px-2 py-0.5 rounded-full bg-[#EA580C] text-white text-[10px] font-bold">
                            EMERGENCY
                          </span>
                        )}
                      </div>
                      <h3 className="font-display text-base font-bold text-[#072916] dark:text-white truncate">
                        {d.title}
                      </h3>
                      <p className="text-xs text-[#1A683B]/75 dark:text-[#D6F7E8]/65">
                        by {d.donorOrg || d.donorName}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-display text-lg font-extrabold text-[#114B29] dark:text-[#34D399] tabular-nums">
                        {formatKg(d.quantityKg)} kg
                      </div>
                      <div className="font-mono text-[10px] text-[#1A683B]/70 dark:text-[#D6F7E8]/60">
                        ~{d.estimatedMeals} meals
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#1A683B]/80 dark:text-[#D6F7E8]/70">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      {distanceKm !== null ? `${distanceKm.toFixed(1)} km · ` : ''}
                      {d.pickupAddress}
                    </span>
                    <span className={`inline-flex items-center gap-1 font-mono ${rem.isCritical ? 'text-[#EA580C] font-bold' : ''}`}>
                      <Clock className="w-3.5 h-3.5" />
                      {rem.label}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={!isApproved || busy}
                    onClick={() => void handleAccept(d)}
                    className="mt-auto w-full py-2.5 rounded-xl bg-[#114B29] hover:bg-[#1A683B] dark:bg-[#10B981] dark:hover:bg-[#34D399] text-white dark:text-[#072916] text-xs font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isApproved ? 'Accept Rescue Batch' : t('awaitingApproval')}
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Managed Deliveries + Category Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#072916] dark:text-white">
            Managed Deliveries ({managed.length})
          </h2>
          {managed.length === 0 ? (
            <EmptyState
              icon={Truck}
              title="No active deliveries"
              description="Accepted batches will appear here for volunteer dispatch, Delivery QR scanning, and distribution proof."
            />
          ) : (
            <div className="space-y-3">
              {managed.map((d) => {
                const canAssign = ['ACCEPTED', 'VOLUNTEER_ASSIGNED', 'PICKUP_IN_PROGRESS'].includes(d.status);
                const canScanDelivery = ['COLLECTED', 'IN_TRANSIT'].includes(d.status);
                const canRelease = ['ACCEPTED', 'VOLUNTEER_ASSIGNED'].includes(d.status);
                const canLogProof = d.status === 'DELIVERED';

                return (
                  <article key={d.id} className="surface-card p-5 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <StatusBadge status={d.status} />
                        <h3 className="font-display text-base font-bold text-[#072916] dark:text-white mt-1.5">
                          {d.title}
                        </h3>
                        <p className="text-xs text-[#1A683B]/75 dark:text-[#D6F7E8]/65">
                          Rider: {d.assignedVolunteerName || 'Not assigned yet'}
                        </p>
                      </div>
                      <span className="font-mono text-sm font-bold text-[#114B29] dark:text-[#34D399] tabular-nums">
                        {formatKg(d.quantityKg)} kg · {d.estimatedMeals} meals
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {canAssign && (
                        <button
                          type="button"
                          onClick={() => setAssignTarget(d)}
                          className="px-3 py-1.5 rounded-xl bg-[#D6F7E8] text-[#072916] dark:bg-[#10B981]/20 dark:text-[#34D399] text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <Truck className="w-3.5 h-3.5" />
                          {d.assignedVolunteerId ? 'Reassign Volunteer' : 'Assign Volunteer'}
                        </button>
                      )}
                      {canScanDelivery && (
                        <button
                          type="button"
                          onClick={() => setScanTarget(d)}
                          className="px-3 py-1.5 rounded-xl bg-[#114B29] text-white dark:bg-[#10B981] dark:text-[#072916] text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <QrCode className="w-3.5 h-3.5" />
                          Verify Delivery QR
                        </button>
                      )}
                      {canLogProof && (
                        <button
                          type="button"
                          onClick={() => {
                            setBeneficiaries(String(Math.max(10, Math.round(d.estimatedMeals * 0.85))));
                            setProofTarget(d);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-[#EA580C] text-white text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Log Distribution Proof
                        </button>
                      )}
                      {canRelease && (
                        <button
                          type="button"
                          onClick={() => setReleaseTarget(d)}
                          className="ml-auto px-3 py-1.5 rounded-xl text-xs font-semibold text-[#114B29]/75 hover:bg-red-50 hover:text-red-700 dark:text-[#D6F7E8]/70 dark:hover:bg-red-950/40 inline-flex items-center gap-1"
                        >
                          <Undo2 className="w-3.5 h-3.5" />
                          Release
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Category Breakdown Donut */}
        <section className="surface-card p-6 space-y-4">
          <h2 className="font-display text-base font-bold text-[#072916] dark:text-white">
            Category Breakdown
          </h2>
          {categoryData.length === 0 ? (
            <p className="text-xs text-[#1A683B]/75 dark:text-[#D6F7E8]/65 py-8 text-center">
              Accept batches to visualize food categories.
            </p>
          ) : (
            <>
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={52}
                      outerRadius={76}
                      paddingAngle={3}
                    >
                      {categoryData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-1.5">
                {categoryData.map((c) => (
                  <div key={c.name} className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ background: c.color }} />
                      {c.name}
                    </span>
                    <span className="font-mono font-bold tabular-nums">{c.value} kg</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      </div>

      {/* Distribution Proof Records */}
      <section className="surface-card p-6 space-y-3">
        <h2 className="font-display text-base font-bold text-[#072916] dark:text-white">
          Distribution Proof Records ({myDistributions.length})
        </h2>
        {myDistributions.length === 0 ? (
          <p className="text-xs text-[#1A683B]/75 dark:text-[#D6F7E8]/65">
            Completed distributions with beneficiary headcounts will be archived here.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {myDistributions.map((r) => (
              <div
                key={r.id}
                className="rounded-xl p-4 bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634] space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display font-bold text-sm truncate">{r.donationTitle}</span>
                  <span className="font-mono text-xs font-bold text-[#10B981]">
                    {r.beneficiariesCount} served
                  </span>
                </div>
                <div className="text-xs text-[#1A683B]/75 dark:text-[#D6F7E8]/65">
                  {r.communityLocation} · {formatKg(r.quantityKg)} kg ({r.mealsServed} meals)
                </div>
                {r.notes && <p className="text-xs italic opacity-80">{r.notes}</p>}
                <div className="font-mono text-[10px] opacity-60">{formatDateTime(r.createdAt)}</div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Assign Volunteer Modal */}
      <Modal
        open={!!assignTarget}
        onClose={() => setAssignTarget(null)}
        title="Assign Volunteer"
        subtitle={assignTarget ? assignTarget.title : ''}
      >
        <div className="space-y-2.5">
          {volunteers.length === 0 ? (
            <p className="text-xs text-[#1A683B]/75">No volunteers registered yet.</p>
          ) : (
            volunteers.map((v) => (
              <button
                key={v.uid}
                type="button"
                disabled={busy}
                onClick={() => void handleAssign(v)}
                className="w-full p-3.5 rounded-xl border border-[#DCE8E0] dark:border-[#284634] hover:border-[#10B981] flex items-center justify-between gap-3 text-left transition-colors"
              >
                <div>
                  <div className="font-display font-bold text-sm text-[#072916] dark:text-white flex items-center gap-2">
                    {v.displayName}
                    {v.isOnline && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#D6F7E8] text-[#072916] text-[10px] font-mono">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
                        Online
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-[#1A683B]/70 dark:text-[#D6F7E8]/60 font-mono">
                    {v.totalDeliveries} deliveries · {v.city || 'Local'}
                  </div>
                </div>
                <span className="text-xs font-bold text-[#10B981]">Assign →</span>
              </button>
            ))
          )}
        </div>
      </Modal>

      {/* Transactional Distribution Proof Modal */}
      <Modal
        open={!!proofTarget}
        onClose={() => setProofTarget(null)}
        title="Log Distribution Proof"
        subtitle="Atomically updates donor, NGO, and volunteer impact totals."
      >
        <form onSubmit={handleProof} className="space-y-4">
          <label className="block space-y-1 text-xs font-semibold text-[#114B29] dark:text-[#D6F7E8]">
            Beneficiaries Served *
            <input
              type="number"
              required
              min={1}
              value={beneficiaries}
              onChange={(e) => setBeneficiaries(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl font-mono text-sm bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634]"
            />
          </label>
          <label className="block space-y-1 text-xs font-semibold text-[#114B29] dark:text-[#D6F7E8]">
            Community Location *
            <input
              type="text"
              required
              value={communityLoc}
              onChange={(e) => setCommunityLoc(e.target.value)}
              placeholder="Shelter / ward / community kitchen name"
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634]"
            />
          </label>
          <label className="block space-y-1 text-xs font-semibold text-[#114B29] dark:text-[#D6F7E8]">
            Distribution Notes
            <textarea
              rows={2}
              value={proofNotes}
              onChange={(e) => setProofNotes(e.target.value)}
              placeholder="Meal condition, handover details..."
              className="w-full px-3.5 py-2 rounded-xl text-sm bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634] resize-none"
            />
          </label>
          <button
            type="submit"
            disabled={busy}
            className="w-full py-3 rounded-xl bg-[#114B29] text-white dark:bg-[#10B981] dark:text-[#072916] text-sm font-bold disabled:opacity-60"
          >
            {busy ? 'Recording Transaction...' : 'Confirm & Lock Distribution'}
          </button>
        </form>
      </Modal>

      <QrScannerModal
        open={!!scanTarget}
        onClose={() => setScanTarget(null)}
        donation={scanTarget}
        verifyType="DELIVERY"
        onVerifyToken={async (token) => {
          if (!scanTarget) return;
          await verifyQrCode(scanTarget, 'DELIVERY', token, profile);
          showToast('Delivery QR verified! You may now log distribution proof.');
        }}
      />

      <ConfirmDialog
        open={!!releaseTarget}
        onClose={() => setReleaseTarget(null)}
        onConfirm={() => void handleRelease()}
        title="Release Batch to Pool?"
        description="This returns the food batch to AVAILABLE so another verified NGO can rescue it."
        confirmLabel="Release Batch"
        loading={busy}
      />
    </div>
  );
};
