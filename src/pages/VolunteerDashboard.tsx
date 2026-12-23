import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  MapPin,
  Navigation,
  QrCode,
  Radio,
  ShieldAlert,
  Trophy,
  Truck,
  XCircle,
} from 'lucide-react';
import { DirectoryEntry, Donation, UserProfile } from '../types';
import { ACHIEVEMENT_BADGES } from '../utils/constants';
import {
  declineTask,
  markInTransit,
  startPickup,
  updateVolunteerPresence,
  verifyQrCode,
} from '../services/dataService';
import { buildGoogleMapsUrl } from '../utils/geo';
import { KpiCard } from '../components/KpiCard';
import { StatusBadge } from '../components/StatusBadge';
import { QrScannerModal } from '../components/QrScannerModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { useToast } from '../components/Toast';
import { useLanguage } from '../contexts/LanguageContext';
import { formatKg } from '../utils/format';

interface VolunteerDashboardProps {
  profile: UserProfile;
  donations: Donation[];
  directory: DirectoryEntry[];
}

export const VolunteerDashboard: React.FC<VolunteerDashboardProps> = ({
  profile,
  donations,
  directory,
}) => {
  const { showToast } = useToast();
  const { t } = useLanguage();

  const [isOnline, setIsOnline] = useState(!!profile.isOnline);
  const [gpsSharing, setGpsSharing] = useState(profile.gpsSharingEnabled);
  const [scanTarget, setScanTarget] = useState<Donation | null>(null);
  const [declineTarget, setDeclineTarget] = useState<Donation | null>(null);
  const [busy, setBusy] = useState(false);

  const myTasks = useMemo(
    () =>
      donations.filter(
        (d) =>
          d.assignedVolunteerId === profile.uid &&
          ['VOLUNTEER_ASSIGNED', 'PICKUP_IN_PROGRESS', 'COLLECTED', 'IN_TRANSIT'].includes(d.status)
      ),
    [donations, profile.uid]
  );

  const myCompleted = useMemo(
    () =>
      donations.filter(
        (d) =>
          d.assignedVolunteerId === profile.uid &&
          ['DELIVERED', 'DISTRIBUTED'].includes(d.status)
      ),
    [donations, profile.uid]
  );

  const mealsMoved = myCompleted.reduce((s, d) => s + d.estimatedMeals, 0);

  // Sync live GPS pulse when online + sharing enabled + active task
  useEffect(() => {
    if (!isOnline || !gpsSharing || myTasks.length === 0 || !navigator.geolocation) return;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        void updateVolunteerPresence(
          profile.uid,
          profile.displayName,
          true,
          { lat: pos.coords.latitude, lng: pos.coords.longitude },
          true,
          myTasks[0]?.id
        );
      },
      () => {},
      { enableHighAccuracy: false, maximumAge: 15000 }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [isOnline, gpsSharing, myTasks.length, profile.uid, profile.displayName]);

  const toggleOnline = async () => {
    const next = !isOnline;
    setIsOnline(next);
    try {
      await updateVolunteerPresence(
        profile.uid,
        profile.displayName,
        next,
        profile.location,
        gpsSharing,
        myTasks[0]?.id
      );
      showToast(next ? 'You are now Online for rescues.' : 'You are now Offline.');
    } catch {
      setIsOnline(!next);
      showToast('Failed to update availability.', 'error');
    }
  };

  const toggleGpsSharing = async () => {
    const next = !gpsSharing;
    setGpsSharing(next);
    try {
      await updateVolunteerPresence(
        profile.uid,
        profile.displayName,
        isOnline,
        profile.location,
        next,
        myTasks[0]?.id
      );
      showToast(next ? 'Live GPS Sharing enabled.' : 'Live GPS Sharing paused.');
    } catch {
      setGpsSharing(!next);
    }
  };

  const leaderboard = useMemo(
    () =>
      directory
        .filter((d) => d.role === 'VOLUNTEER')
        .sort((a, b) => b.totalDeliveries - a.totalDeliveries || b.totalMealsSaved - a.totalMealsSaved)
        .slice(0, 8),
    [directory]
  );

  const handleDecline = async () => {
    if (!declineTarget) return;
    setBusy(true);
    try {
      await declineTask(declineTarget);
      showToast('Task declined and returned to NGO.');
      setDeclineTarget(null);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to decline task.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Hero with Online/Offline Toggle */}
      <div className="rounded-3xl p-6 sm:p-7 bg-gradient-to-br from-[#072916] via-[#114B29] to-[#1A683B] text-white flex flex-wrap items-center justify-between gap-4 shadow-lg">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-widest text-[#34D399]">
            <Truck className="w-3.5 h-3.5" />
            Volunteer Courier Console
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold mt-1">
            {profile.displayName}
          </h1>
          <p className="text-xs sm:text-sm text-[#D6F7E8]/80 mt-1">
            Execute rapid pickups with single-use Pickup QR verification and privacy-safe GPS.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void toggleOnline()}
          className={`px-5 py-3 rounded-2xl border font-display font-bold text-sm inline-flex items-center gap-2.5 transition-all ${
            isOnline
              ? 'bg-[#10B981] text-[#072916] border-[#34D399]'
              : 'bg-white/10 text-white border-white/25 hover:bg-white/20'
          }`}
        >
          <span
            className={`w-2.5 h-2.5 rounded-full ${
              isOnline ? 'bg-[#072916] animate-pulse' : 'bg-white/50'
            }`}
          />
          {isOnline ? t('online') : t('offline')}
        </button>
      </div>

      {profile.verificationStatus !== 'APPROVED' && (
        <div className="rounded-2xl p-4 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs font-semibold flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          Your volunteer profile is {profile.verificationStatus}. You can toggle availability while waiting for Admin review.
        </div>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <KpiCard index={0} label="Active Tasks" value={myTasks.length} sublabel="Assigned pickups in progress" icon={Truck} accent="emerald" />
        <KpiCard index={1} label="Delivered · Meals Moved" value={`${myCompleted.length} · ${mealsMoved}`} sublabel="QR-verified handovers" icon={CheckCircle2} accent="saffron" />
      </div>

      {/* Live GPS Toggle Strip */}
      <div className="surface-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${gpsSharing ? 'bg-[#D6F7E8] text-[#114B29] dark:bg-[#10B981]/20 dark:text-[#34D399]' : 'bg-[#F4F8F5] dark:bg-[#07100B] text-neutral-500'}`}>
            <Radio className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-bold text-[#072916] dark:text-white">
              Privacy-Safe Live GPS Sharing
            </div>
            <div className="text-xs text-[#1A683B]/75 dark:text-[#D6F7E8]/65">
              Broadcasts only during active tasks and auto-stops on delivery completion.
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void toggleGpsSharing()}
          className={`px-4 py-2 rounded-xl text-xs font-bold border transition-colors ${
            gpsSharing
              ? 'bg-[#114B29] text-white border-[#114B29] dark:bg-[#10B981] dark:text-[#072916]'
              : 'bg-white dark:bg-[#07100B] border-[#DCE8E0] dark:border-[#284634] text-[#114B29] dark:text-[#D6F7E8]'
          }`}
        >
          {gpsSharing ? 'GPS Active' : 'GPS Paused'}
        </button>
      </div>

      {/* Active Task Cards */}
      <section className="space-y-4">
        <h2 className="font-display text-lg font-bold text-[#072916] dark:text-white">
          Active Rescue Tasks ({myTasks.length})
        </h2>

        {myTasks.length === 0 ? (
          <EmptyState
            icon={Truck}
            title="No assigned pickups"
            description="Keep your status Online. When an NGO assigns a batch, your Donor → NGO route will appear here."
          />
        ) : (
          <div className="space-y-4">
            {myTasks.map((d) => {
              const postPickup = ['COLLECTED', 'IN_TRANSIT'].includes(d.status);
              const mapsUrl = postPickup
                ? buildGoogleMapsUrl(d.ngoLocation, d.ngoAddress || d.acceptedByNgoName)
                : buildGoogleMapsUrl(d.pickupLocation, d.pickupAddress);

              return (
                <article key={d.id} className="surface-card p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <StatusBadge status={d.status} />
                      <h3 className="font-display text-lg font-bold text-[#072916] dark:text-white mt-1.5">
                        {d.title}
                      </h3>
                    </div>
                    <div className="font-mono text-sm font-bold text-[#114B29] dark:text-[#34D399] tabular-nums">
                      {formatKg(d.quantityKg)} kg · {d.estimatedMeals} meals
                    </div>
                  </div>

                  {/* Donor -> NGO Route Connector */}
                  <div className="rounded-2xl bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634] p-4 grid grid-cols-1 sm:grid-cols-2 gap-4 relative">
                    <div className="flex items-start gap-2.5">
                      <span className={`w-3 h-3 rounded-full mt-1 shrink-0 ${!postPickup ? 'bg-[#EA580C] ring-4 ring-[#EA580C]/20' : 'bg-[#10B981]'}`} />
                      <div className="min-w-0">
                        <div className="text-[10px] font-mono uppercase tracking-wider text-[#1A683B]/70 dark:text-[#D6F7E8]/60">
                          Pickup (Donor)
                        </div>
                        <div className="text-xs font-bold text-[#072916] dark:text-white truncate">
                          {d.donorOrg || d.donorName}
                        </div>
                        <div className="text-xs text-[#1A683B]/75 dark:text-[#D6F7E8]/65 truncate">
                          {d.pickupAddress}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <span className={`w-3 h-3 rounded-full mt-1 shrink-0 ${postPickup ? 'bg-[#10B981] ring-4 ring-[#10B981]/25' : 'bg-[#DCE8E0] dark:bg-[#284634]'}`} />
                      <div className="min-w-0">
                        <div className="text-[10px] font-mono uppercase tracking-wider text-[#1A683B]/70 dark:text-[#D6F7E8]/60">
                          Drop-Off (NGO)
                        </div>
                        <div className="text-xs font-bold text-[#072916] dark:text-white truncate">
                          {d.acceptedByNgoName || 'Verified NGO'}
                        </div>
                        <div className="text-xs text-[#1A683B]/75 dark:text-[#D6F7E8]/65 truncate">
                          {d.ngoAddress || 'See map pin'}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-2 rounded-xl bg-[#072315] text-[#34D399] border border-[#284634] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#0C3621]"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      Navigate to {postPickup ? 'NGO' : 'Donor'}
                    </a>

                    {d.status === 'VOLUNTEER_ASSIGNED' && (
                      <button
                        type="button"
                        onClick={async () => {
                          await startPickup(d);
                          showToast('Pickup started! Scan Pickup QR at handover.');
                        }}
                        className="px-3.5 py-2 rounded-xl bg-[#114B29] text-white dark:bg-[#10B981] dark:text-[#072916] text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        Start Pickup
                      </button>
                    )}

                    {['VOLUNTEER_ASSIGNED', 'PICKUP_IN_PROGRESS'].includes(d.status) && (
                      <button
                        type="button"
                        onClick={() => setScanTarget(d)}
                        className="px-3.5 py-2 rounded-xl bg-[#EA580C] text-white text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        Scan Pickup QR
                      </button>
                    )}

                    {d.status === 'COLLECTED' && (
                      <button
                        type="button"
                        onClick={async () => {
                          await markInTransit(d);
                          showToast('Marked In Transit to NGO.');
                        }}
                        className="px-3.5 py-2 rounded-xl bg-[#10B981] text-[#072916] text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <Truck className="w-3.5 h-3.5" />
                        Mark In Transit
                      </button>
                    )}

                    {['VOLUNTEER_ASSIGNED', 'PICKUP_IN_PROGRESS'].includes(d.status) && (
                      <button
                        type="button"
                        onClick={() => setDeclineTarget(d)}
                        className="ml-auto px-3 py-2 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40 inline-flex items-center gap-1"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Decline
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Scrollable Achievement Badges */}
      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold text-[#072916] dark:text-white flex items-center gap-2">
          <Award className="w-5 h-5 text-[#F59E0B]" />
          Achievement Badges
        </h2>
        <div className="flex gap-3 overflow-x-auto pb-2">
          {ACHIEVEMENT_BADGES.map((b) => {
            const unlocked = myCompleted.length >= b.threshold;
            return (
              <div
                key={b.id}
                className={`shrink-0 w-48 rounded-2xl p-4 border transition-all ${
                  unlocked
                    ? 'bg-gradient-to-br from-[#D6F7E8] to-white border-[#10B981]/50 dark:from-[#10B981]/20 dark:to-[#0F1D15] dark:border-[#34D399]/50'
                    : 'surface-card opacity-55'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <Award className={`w-6 h-6 ${unlocked ? 'text-[#EA580C]' : 'text-neutral-400'}`} />
                  <span className="font-mono text-[10px] font-bold">
                    {unlocked ? 'UNLOCKED' : `${myCompleted.length}/${b.threshold}`}
                  </span>
                </div>
                <div className="font-display font-bold text-sm text-[#072916] dark:text-white">
                  {b.title}
                </div>
                <div className="text-[11px] text-[#1A683B]/75 dark:text-[#D6F7E8]/65 mt-0.5">
                  {b.desc}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Volunteer Leaderboard */}
      <section className="surface-card p-6 space-y-4">
        <h2 className="font-display text-base font-bold text-[#072916] dark:text-white flex items-center gap-2">
          <Trophy className="w-5 h-5 text-[#F59E0B]" />
          Volunteer Leaderboard
        </h2>
        <div className="space-y-2">
          {leaderboard.map((v, idx) => {
            const medal =
              idx === 0
                ? 'bg-amber-400 text-[#072916]'
                : idx === 1
                ? 'bg-slate-300 text-[#072916]'
                : idx === 2
                ? 'bg-orange-400 text-white'
                : 'bg-[#F4F8F5] dark:bg-[#07100B] text-[#114B29] dark:text-[#D6F7E8]';
            return (
              <div
                key={v.uid}
                className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border ${
                  v.uid === profile.uid
                    ? 'border-[#10B981] bg-[#D6F7E8]/35 dark:bg-[#10B981]/10'
                    : 'border-[#DCE8E0] dark:border-[#284634]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className={`w-7 h-7 rounded-lg font-mono text-xs font-bold flex items-center justify-center shrink-0 ${medal}`}>
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-bold truncate text-[#072916] dark:text-white">
                      {v.displayName}
                    </div>
                    <div className="text-[11px] text-[#1A683B]/70 dark:text-[#D6F7E8]/60 font-mono">
                      {v.city || 'Active Courier'}
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono text-sm font-bold text-[#114B29] dark:text-[#34D399] tabular-nums">
                    {v.totalDeliveries} runs
                  </div>
                  <div className="font-mono text-[10px] opacity-65 tabular-nums">
                    {v.totalMealsSaved} meals
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <QrScannerModal
        open={!!scanTarget}
        onClose={() => setScanTarget(null)}
        donation={scanTarget}
        verifyType="PICKUP"
        onVerifyToken={async (token) => {
          if (!scanTarget) return;
          await verifyQrCode(scanTarget, 'PICKUP', token, profile);
          showToast('Pickup QR verified! Tap Mark In Transit as you head to the NGO.');
        }}
      />

      <ConfirmDialog
        open={!!declineTarget}
        onClose={() => setDeclineTarget(null)}
        onConfirm={() => void handleDecline()}
        title="Decline Pickup Task?"
        description="This returns the batch to the NGO so another volunteer can be dispatched."
        confirmLabel="Decline Task"
        danger
        loading={busy}
      />
    </div>
  );
};
