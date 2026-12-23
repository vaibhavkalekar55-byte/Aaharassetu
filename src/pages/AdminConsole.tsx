import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import {
  AlertTriangle,
  Download,
  Leaf,
  MessageSquareWarning,
  Settings,
  ShieldCheck,
  Users,
  Utensils,
} from 'lucide-react';
import {
  Complaint,
  DirectoryEntry,
  Donation,
  PlatformConfig,
  QrVerification,
  UserProfile,
} from '../types';
import {
  CATEGORY_COLOR_MAP,
  FOOD_CATEGORIES,
} from '../utils/constants';
import {
  expireDonationAdmin,
  savePlatformConfigAdmin,
  updateComplaintAdmin,
  updateUserVerificationAdmin,
} from '../services/dataService';
import { exportToSafeCsv } from '../utils/csv';
import { KpiCard } from '../components/KpiCard';
import { StatusBadge, VerificationBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import { useToast } from '../components/Toast';
import { useLanguage } from '../contexts/LanguageContext';
import { formatDateTime, formatKg } from '../utils/format';

interface AdminConsoleProps {
  profile: UserProfile;
  donations: Donation[];
  directory: DirectoryEntry[];
  complaints: Complaint[];
  qrVerifications: QrVerification[];
  platformConfig: PlatformConfig;
}

export const AdminConsole: React.FC<AdminConsoleProps> = ({
  profile,
  donations,
  directory,
  complaints,
  qrVerifications,
  platformConfig,
}) => {
  const { showToast } = useToast();
  const { t } = useLanguage();

  const [userFilter, setUserFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('ALL');
  const [resolveTarget, setResolveTarget] = useState<Complaint | null>(null);
  const [resolutionNote, setResolutionNote] = useState('');
  const [expiryMins, setExpiryMins] = useState(String(platformConfig.expiryAlertMinutes));
  const [maxRadius, setMaxRadius] = useState(String(platformConfig.maxRadiusKm));
  const [emergencyMode, setEmergencyMode] = useState(platformConfig.globalEmergencyMode);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setExpiryMins(String(platformConfig.expiryAlertMinutes));
    setMaxRadius(String(platformConfig.maxRadiusKm));
    setEmergencyMode(platformConfig.globalEmergencyMode);
  }, [platformConfig.expiryAlertMinutes, platformConfig.maxRadiusKm, platformConfig.globalEmergencyMode]);

  const validDonations = useMemo(
    () => donations.filter((d) => d.status !== 'CANCELLED' && d.status !== 'EXPIRED'),
    [donations]
  );

  const totalKg = validDonations.reduce((s, d) => s + d.quantityKg, 0);
  const totalMeals = validDonations.reduce((s, d) => s + d.estimatedMeals, 0);
  const pendingUsers = directory.filter((u) => u.verificationStatus === 'PENDING');
  const openTickets = complaints.filter((c) => c.status !== 'RESOLVED').length;

  const expiringAlerts = useMemo(
    () =>
      donations.filter(
        (d) =>
          !['DISTRIBUTED', 'CANCELLED', 'EXPIRED'].includes(d.status) &&
          d.safeUntil <= Date.now()
      ),
    [donations]
  );

  const filteredUsers = useMemo(
    () =>
      directory.filter((u) =>
        userFilter === 'ALL' ? true : u.verificationStatus === userFilter
      ),
    [directory, userFilter]
  );

  const weeklyImpact = useMemo(() => {
    const days: { label: string; meals: number; key: string }[] = [];
    for (let i = 6; i >= 0; i--) {
      const dt = new Date();
      dt.setHours(0, 0, 0, 0);
      dt.setDate(dt.getDate() - i);
      days.push({
        label: dt.toLocaleDateString(undefined, { weekday: 'short' }),
        meals: 0,
        key: dt.toISOString().slice(0, 10),
      });
    }
    validDonations.forEach((d) => {
      const key = new Date(d.createdAt).toISOString().slice(0, 10);
      const b = days.find((x) => x.key === key);
      if (b) b.meals += d.estimatedMeals;
    });
    return days;
  }, [validDonations]);

  const categoryBreakdown = useMemo(() => {
    const map: Record<string, number> = {};
    validDonations.forEach((d) => {
      map[d.category] = (map[d.category] || 0) + d.quantityKg;
    });
    return FOOD_CATEGORIES.filter((c) => map[c.id] > 0).map((c) => ({
      name: c.label,
      value: Number(map[c.id].toFixed(1)),
      color: CATEGORY_COLOR_MAP[c.id],
    }));
  }, [validDonations]);

  // Heatmap matrix: Category x Stage
  const stageCols = ['AVAILABLE', 'ACCEPTED', 'COLLECTED', 'IN_TRANSIT', 'DELIVERED', 'DISTRIBUTED'] as const;
  const maxHeat = useMemo(() => {
    let m = 1;
    FOOD_CATEGORIES.forEach((cat) => {
      stageCols.forEach((st) => {
        const count = donations.filter((d) => d.category === cat.id && d.status === st).length;
        if (count > m) m = count;
      });
    });
    return m;
  }, [donations]);

  const handleExport = () => {
    exportToSafeCsv(
      `aaharasetu-ledger-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'ID',
        'Title',
        'Category',
        'Diet',
        'Qty (kg)',
        'Est. Meals',
        'Status',
        'Donor',
        'NGO',
        'Volunteer',
        'Pickup QR Verified',
        'Delivery QR Verified',
        'Created At',
      ],
      donations.map((d) => [
        d.id,
        d.title,
        d.category,
        d.dietaryType,
        d.quantityKg,
        d.estimatedMeals,
        d.status,
        d.donorOrg || d.donorName,
        d.acceptedByNgoName || '',
        d.assignedVolunteerName || '',
        d.pickupQrVerified,
        d.deliveryQrVerified,
        new Date(d.createdAt).toISOString(),
      ])
    );
    showToast('Safe CSV exported (formula-injection protected).');
  };

  const handleVerifyUser = async (
    u: DirectoryEntry,
    status: 'APPROVED' | 'REJECTED' | 'SUSPENDED'
  ) => {
    setBusy(true);
    try {
      await updateUserVerificationAdmin(u.uid, u.displayName, status, profile);
      showToast(`${u.displayName} marked ${status}.`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleResolveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolveTarget) return;
    setBusy(true);
    try {
      await updateComplaintAdmin(resolveTarget, 'RESOLVED', resolutionNote, profile);
      showToast('Ticket resolved and reporter notified.');
      setResolveTarget(null);
      setResolutionNote('');
    } catch {
      showToast('Failed to resolve ticket.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await savePlatformConfigAdmin(
        {
          expiryAlertMinutes: Math.max(15, Number(expiryMins) || 90),
          maxRadiusKm: Math.max(2, Number(maxRadius) || 25),
          globalEmergencyMode: emergencyMode,
        },
        profile
      );
      showToast('System configuration saved.');
    } catch {
      showToast('Could not save config.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Executive Hero */}
      <div className="rounded-3xl p-6 sm:p-7 bg-gradient-to-br from-[#072916] via-[#0F3D22] to-[#072315] border border-[#284634] text-white flex flex-wrap items-center justify-between gap-4 shadow-lg">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-widest text-[#34D399]">
            <ShieldCheck className="w-3.5 h-3.5" />
            Admin Command Console
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold mt-1">
            Safety, Governance & Impact Telemetry
          </h1>
          <p className="text-xs sm:text-sm text-[#D6F7E8]/75 mt-1">
            Verified operator: {profile.email}
          </p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          className="px-5 py-3 rounded-2xl bg-[#10B981] hover:bg-[#34D399] text-[#072916] font-display font-bold text-sm inline-flex items-center gap-2 transition-colors shadow-lg"
        >
          <Download className="w-4 h-4" />
          {t('exportCsv')}
        </button>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard index={0} label="Total Rescued" value={`${formatKg(totalKg)} kg`} sublabel="Excluding cancelled/expired" icon={Leaf} accent="emerald" />
        <KpiCard index={1} label="Meals Saved" value={totalMeals} sublabel={`${donations.length} total batches`} icon={Utensils} accent="forest" />
        <KpiCard index={2} label="Total Users" value={directory.length} sublabel="Donors, NGOs & riders" icon={Users} accent="amber" />
        <KpiCard
          index={3}
          label="Pending Verify · Tickets"
          value={`${pendingUsers.length} · ${openTickets}`}
          sublabel="Action queue"
          icon={AlertTriangle}
          accent="saffron"
        />
      </div>

      {/* Analytics Suite: Bar + Donut with center total kg */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 surface-card p-6">
          <h2 className="font-display text-base font-bold text-[#072916] dark:text-white mb-4">
            Weekly Impact (Meals Saved)
          </h2>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyImpact}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(16,185,129,0.14)" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#1A683B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#1A683B' }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip contentStyle={{ background: '#072916', border: '1px solid #284634', borderRadius: 12, color: '#D6F7E8', fontSize: 12 }} />
                <Bar dataKey="meals" fill="#10B981" radius={[8, 8, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="surface-card p-6 flex flex-col">
          <h2 className="font-display text-base font-bold text-[#072916] dark:text-white mb-2">
            Category Breakdown
          </h2>
          <div className="relative h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categoryBreakdown.length > 0 ? categoryBreakdown : [{ name: 'No data', value: 1, color: '#DCE8E0' }]}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={56}
                  outerRadius={80}
                  paddingAngle={2}
                >
                  {(categoryBreakdown.length > 0 ? categoryBreakdown : [{ name: 'No data', value: 1, color: '#DCE8E0' }]).map((c) => (
                    <Cell key={c.name} fill={c.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="font-display text-xl font-extrabold text-[#072916] dark:text-white tabular-nums">
                {formatKg(totalKg)} kg
              </span>
              <span className="text-[10px] font-mono uppercase text-[#1A683B]/70 dark:text-[#D6F7E8]/60">
                Total Volume
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Category x Stage Rescue Heatmap */}
      <section className="surface-card p-6 space-y-4 overflow-x-auto">
        <h2 className="font-display text-base font-bold text-[#072916] dark:text-white">
          Category × Stage Rescue Heatmap
        </h2>
        <div className="min-w-[600px]">
          <div className="grid grid-cols-7 gap-1.5 text-[10px] font-mono font-bold text-[#1A683B]/75 dark:text-[#D6F7E8]/65 mb-2">
            <div>CATEGORY</div>
            {stageCols.map((st) => (
              <div key={st} className="text-center truncate">
                {st.replace('_', ' ')}
              </div>
            ))}
          </div>
          <div className="space-y-1.5">
            {FOOD_CATEGORIES.map((cat) => (
              <div key={cat.id} className="grid grid-cols-7 gap-1.5 items-center">
                <div className="text-xs font-semibold text-[#072916] dark:text-white truncate pr-2">
                  {cat.label}
                </div>
                {stageCols.map((st) => {
                  const count = donations.filter(
                    (d) => d.category === cat.id && d.status === st
                  ).length;
                  const alpha = count === 0 ? 0.08 : 0.2 + (count / maxHeat) * 0.78;
                  return (
                    <div
                      key={st}
                      className="h-9 rounded-lg flex items-center justify-center font-mono text-xs font-bold border border-[#10B981]/15 tabular-nums"
                      style={{
                        backgroundColor: `rgba(16, 185, 129, ${alpha})`,
                        color: alpha > 0.55 ? '#FFFFFF' : '#072916',
                      }}
                    >
                      {count}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Expired Donation Alerts */}
      {expiringAlerts.length > 0 && (
        <section className="rounded-2xl p-5 bg-red-50 dark:bg-red-950/35 border border-red-200 dark:border-red-800 space-y-3">
          <h2 className="font-display text-base font-bold text-red-900 dark:text-red-200 flex items-center gap-2">
            <AlertTriangle className="w-5 h-5" />
            Expired Safe-Window Alerts ({expiringAlerts.length})
          </h2>
          <div className="space-y-2">
            {expiringAlerts.map((d) => (
              <div
                key={d.id}
                className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-[#0F1D15] p-3 rounded-xl border border-red-200 dark:border-red-900"
              >
                <div className="flex items-center gap-2">
                  <StatusBadge status={d.status} />
                  <span className="text-sm font-bold">{d.title}</span>
                  <span className="font-mono text-xs opacity-65">({d.donorName})</span>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    await expireDonationAdmin(d, profile);
                    showToast('Marked batch expired.');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold"
                >
                  Mark Expired
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* User Management & Pending Approvals */}
      <section className="surface-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-base font-bold text-[#072916] dark:text-white">
            User Management & Approvals ({filteredUsers.length})
          </h2>
          <div className="flex gap-1.5 flex-wrap">
            {(['ALL', 'PENDING', 'APPROVED', 'REJECTED'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setUserFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-colors ${
                  userFilter === f
                    ? 'bg-[#114B29] text-white border-[#114B29] dark:bg-[#10B981] dark:text-[#072916]'
                    : 'border-[#DCE8E0] dark:border-[#284634] text-[#114B29] dark:text-[#D6F7E8]'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
          {filteredUsers.map((u) => (
            <div
              key={u.uid}
              className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634]"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-display font-bold text-sm text-[#072916] dark:text-white">
                    {u.displayName}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#072916] text-[#34D399] font-mono text-[10px]">
                    {u.role}
                  </span>
                  <VerificationBadge status={u.verificationStatus} />
                </div>
                <div className="text-xs text-[#1A683B]/70 dark:text-[#D6F7E8]/60 font-mono mt-0.5">
                  {u.organizationName || u.city || 'Independent'} · {u.totalDeliveries} deliveries
                </div>
              </div>
              <div className="flex items-center gap-2">
                {u.verificationStatus !== 'APPROVED' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleVerifyUser(u, 'APPROVED')}
                    className="px-3 py-1.5 rounded-lg bg-[#114B29] text-white dark:bg-[#10B981] dark:text-[#072916] text-xs font-bold"
                  >
                    Approve
                  </button>
                )}
                {u.role !== 'ADMIN' && u.verificationStatus !== 'SUSPENDED' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleVerifyUser(u, 'SUSPENDED')}
                    className="px-3 py-1.5 rounded-lg border border-red-300 text-red-700 dark:border-red-800 dark:text-red-300 text-xs font-bold"
                  >
                    Suspend
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Complaints & System Config */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="surface-card p-6 space-y-4">
          <h2 className="font-display text-base font-bold text-[#072916] dark:text-white flex items-center gap-2">
            <MessageSquareWarning className="w-4.5 h-4.5 text-[#EA580C]" />
            Complaints & Disputes ({complaints.length})
          </h2>
          {complaints.length === 0 ? (
            <p className="text-xs text-[#1A683B]/75 dark:text-[#D6F7E8]/65">No open tickets.</p>
          ) : (
            <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
              {complaints.map((c) => (
                <div
                  key={c.id}
                  className="p-3.5 rounded-xl bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm truncate">{c.subject}</span>
                    <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300">
                      {c.status}
                    </span>
                  </div>
                  <p className="text-xs opacity-80">{c.description}</p>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] opacity-65">
                      {c.reporterName} ({c.reporterRole})
                    </span>
                    <div className="flex gap-1.5">
                      {c.status === 'OPEN' && (
                        <button
                          type="button"
                          onClick={async () => {
                            await updateComplaintAdmin(c, 'INVESTIGATING', 'Under active admin review.', profile);
                            showToast('Ticket marked Investigating.');
                          }}
                          className="px-2.5 py-1 rounded-lg bg-amber-500 text-white text-[11px] font-bold"
                        >
                          Investigate
                        </button>
                      )}
                      {c.status !== 'RESOLVED' && (
                        <button
                          type="button"
                          onClick={() => setResolveTarget(c)}
                          className="px-2.5 py-1 rounded-lg bg-[#114B29] text-white dark:bg-[#10B981] dark:text-[#072916] text-[11px] font-bold"
                        >
                          Resolve
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <form onSubmit={handleSaveConfig} className="surface-card p-6 space-y-4">
          <h2 className="font-display text-base font-bold text-[#072916] dark:text-white flex items-center gap-2">
            <Settings className="w-4.5 h-4.5 text-[#10B981]" />
            System Configuration
          </h2>
          <label className="block space-y-1 text-xs font-semibold text-[#114B29] dark:text-[#D6F7E8]">
            Expiry Alert Threshold (minutes)
            <input
              type="number"
              min={15}
              value={expiryMins}
              onChange={(e) => setExpiryMins(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl font-mono text-sm bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634]"
            />
          </label>
          <label className="block space-y-1 text-xs font-semibold text-[#114B29] dark:text-[#D6F7E8]">
            Max Matching Radius (km)
            <input
              type="number"
              min={2}
              value={maxRadius}
              onChange={(e) => setMaxRadius(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl font-mono text-sm bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634]"
            />
          </label>
          <label className="flex items-center justify-between p-3.5 rounded-xl bg-orange-50 dark:bg-orange-950/30 border border-[#EA580C]/30 cursor-pointer">
            <div>
              <div className="text-xs font-bold text-[#EA580C]">Global Emergency Mode</div>
              <div className="text-[11px] opacity-80">Displays high-priority rescue banner across all apps.</div>
            </div>
            <input
              type="checkbox"
              checked={emergencyMode}
              onChange={(e) => setEmergencyMode(e.target.checked)}
              className="w-4.5 h-4.5 accent-[#EA580C]"
            />
          </label>
          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 rounded-xl bg-[#114B29] text-white dark:bg-[#10B981] dark:text-[#072916] text-xs font-bold"
          >
            Save Configuration
          </button>
        </form>
      </div>

      {/* Immutable QR Verification Ledger */}
      <section className="surface-card p-6 space-y-3">
        <h2 className="font-display text-base font-bold text-[#072916] dark:text-white">
          Immutable QR Verification Ledger ({qrVerifications.length})
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead>
              <tr className="border-b border-[#DCE8E0] dark:border-[#284634] text-[#1A683B]/75 dark:text-[#D6F7E8]/65">
                <th className="py-2 pr-3">TIME</th>
                <th className="py-2 pr-3">TYPE</th>
                <th className="py-2 pr-3">BATCH</th>
                <th className="py-2 pr-3">TOKEN</th>
                <th className="py-2 pr-3">ACTOR</th>
              </tr>
            </thead>
            <tbody>
              {qrVerifications.slice(0, 25).map((v) => (
                <tr key={v.id} className="border-b border-[#DCE8E0]/50 dark:border-[#284634]/50">
                  <td className="py-2 pr-3 whitespace-nowrap">{formatDateTime(v.timestamp)}</td>
                  <td className="py-2 pr-3 font-bold text-[#10B981]">{v.type}</td>
                  <td className="py-2 pr-3 max-w-[200px] truncate">{v.donationTitle}</td>
                  <td className="py-2 pr-3">{v.tokenPreview}</td>
                  <td className="py-2 pr-3 whitespace-nowrap">{v.verifiedByName} ({v.verifiedByRole})</td>
                </tr>
              ))}
              {qrVerifications.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-center opacity-60">
                    No QR verifications logged yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Resolve Ticket Modal */}
      <Modal
        open={!!resolveTarget}
        onClose={() => setResolveTarget(null)}
        title="Resolve Complaint"
        subtitle={resolveTarget?.subject}
      >
        <form onSubmit={handleResolveSubmit} className="space-y-4">
          <label className="block space-y-1 text-xs font-semibold text-[#114B29] dark:text-[#D6F7E8]">
            Resolution Note (sent to reporter) *
            <textarea
              required
              rows={3}
              value={resolutionNote}
              onChange={(e) => setResolutionNote(e.target.value)}
              placeholder="Explain the action taken to resolve this issue..."
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634] resize-none"
            />
          </label>
          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 rounded-xl bg-[#114B29] text-white dark:bg-[#10B981] dark:text-[#072916] text-xs font-bold"
          >
            Confirm Resolution
          </button>
        </form>
      </Modal>
    </div>
  );
};
