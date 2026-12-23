import React, { useMemo, useState } from 'react';
import {
  Building2,
  Compass,
  MapPin,
  Navigation,
  Package,
  Radar,
  Truck,
} from 'lucide-react';
import { DirectoryEntry, Donation, LocationUpdate, UserProfile } from '../types';
import { DEFAULT_CENTER } from '../utils/constants';
import {
  buildGoogleMapsUrl,
  estimateEtaMinutes,
  haversineKm,
  isValidCoord,
} from '../utils/geo';
import { StatusBadge } from '../components/StatusBadge';
import { useLanguage } from '../contexts/LanguageContext';
import { formatKg } from '../utils/format';

interface LiveRescueMapPageProps {
  profile: UserProfile;
  donations: Donation[];
  directory: DirectoryEntry[];
  locationUpdates: LocationUpdate[];
}

interface RadarPin {
  id: string;
  kind: 'DONATION' | 'NGO' | 'VOLUNTEER';
  label: string;
  sublabel: string;
  lat: number;
  lng: number;
  urgent?: boolean;
  x: number;
  y: number;
  distanceKm: number;
  status?: Donation['status'];
}

export const LiveRescueMapPage: React.FC<LiveRescueMapPageProps> = ({
  profile,
  donations,
  directory,
  locationUpdates,
}) => {
  const { t } = useLanguage();
  const [selectedPin, setSelectedPin] = useState<RadarPin | null>(null);
  const [rangeKm, setRangeKm] = useState(20);

  const center = isValidCoord(profile.location) ? profile.location : DEFAULT_CENTER;

  const activeDonations = useMemo(
    () =>
      donations.filter(
        (d) => !['DISTRIBUTED', 'CANCELLED', 'EXPIRED'].includes(d.status)
      ),
    [donations]
  );
  const verifiedNgos = useMemo(
    () => directory.filter((u) => u.role === 'NGO' && u.verificationStatus === 'APPROVED'),
    [directory]
  );
  const onlineRiders = useMemo(
    () => directory.filter((u) => u.role === 'VOLUNTEER' && u.isOnline),
    [directory]
  );

  // Project lat/lng onto normalized 0..100 radar viewport
  const project = (lat: number, lng: number, seed: number) => {
    const dLat = (lat - center.lat) * 111; // km
    const dLng = (lng - center.lng) * 111 * Math.cos((center.lat * Math.PI) / 180);
    const scale = 42 / Math.max(5, rangeKm);
    let x = 50 + dLng * scale;
    let y = 50 - dLat * scale;
    if (!Number.isFinite(x) || !Number.isFinite(y) || (Math.abs(dLat) < 0.01 && Math.abs(dLng) < 0.01)) {
      const ang = (seed * 137.5 * Math.PI) / 180;
      const r = 14 + (seed % 5) * 6;
      x = 50 + Math.cos(ang) * r;
      y = 50 + Math.sin(ang) * r;
    }
    return {
      x: Math.max(10, Math.min(90, x)),
      y: Math.max(10, Math.min(90, y)),
    };
  };

  const pins = useMemo<RadarPin[]>(() => {
    const list: RadarPin[] = [];
    activeDonations.forEach((d, idx) => {
      const pt = isValidCoord(d.pickupLocation) ? d.pickupLocation : center;
      const { x, y } = project(pt.lat, pt.lng, idx + 1);
      list.push({
        id: `d-${d.id}`,
        kind: 'DONATION',
        label: d.title,
        sublabel: `${formatKg(d.quantityKg)} kg · ${d.estimatedMeals} meals`,
        lat: pt.lat,
        lng: pt.lng,
        urgent: d.isUrgent || d.isEmergency,
        x,
        y,
        distanceKm: haversineKm(center, pt),
        status: d.status,
      });
    });
    verifiedNgos.forEach((n, idx) => {
      const pt = isValidCoord(n.location) ? n.location : center;
      const { x, y } = project(pt.lat, pt.lng, idx + 11);
      list.push({
        id: `n-${n.uid}`,
        kind: 'NGO',
        label: n.organizationName || n.displayName,
        sublabel: n.city || 'Verified NGO',
        lat: pt.lat,
        lng: pt.lng,
        x,
        y,
        distanceKm: haversineKm(center, pt),
      });
    });
    locationUpdates.forEach((loc, idx) => {
      const { x, y } = project(loc.lat, loc.lng, idx + 23);
      list.push({
        id: `v-${loc.volunteerId}`,
        kind: 'VOLUNTEER',
        label: loc.volunteerName,
        sublabel: loc.donationId ? 'Active Transit' : 'Online Rider',
        lat: loc.lat,
        lng: loc.lng,
        x,
        y,
        distanceKm: haversineKm(center, { lat: loc.lat, lng: loc.lng }),
      });
    });
    return list;
  }, [activeDonations, verifiedNgos, locationUpdates, rangeKm, center.lat, center.lng]);

  const nearestRescue = useMemo(
    () =>
      pins
        .filter((p) => p.kind === 'DONATION')
        .sort((a, b) => a.distanceKm - b.distanceKm)[0] || null,
    [pins]
  );

  // Build dashed transit links between active donations and volunteers/NGOs
  const transitLinks = useMemo(() => {
    const links: { x1: number; y1: number; x2: number; y2: number; key: string }[] = [];
    activeDonations.forEach((d) => {
      if (!d.assignedVolunteerId) return;
      const dPin = pins.find((p) => p.id === `d-${d.id}`);
      const vPin = pins.find((p) => p.id === `v-${d.assignedVolunteerId}`);
      if (dPin && vPin) {
        links.push({ x1: vPin.x, y1: vPin.y, x2: dPin.x, y2: dPin.y, key: `${d.id}-v` });
      }
    });
    return links;
  }, [activeDonations, pins]);

  return (
    <div className="space-y-6">
      {/* Network KPI Strip */}
      <div className="grid grid-cols-3 gap-3">
        <div className="surface-card p-4 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#D6F7E8] text-[#114B29] dark:bg-[#10B981]/20 dark:text-[#34D399] flex items-center justify-center shrink-0">
            <Package className="w-4.5 h-4.5" />
          </div>
          <div>
            <div className="font-display text-xl font-extrabold tabular-nums">{activeDonations.length}</div>
            <div className="text-[11px] font-semibold opacity-70">Active Batches</div>
          </div>
        </div>
        <div className="surface-card p-4 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300 flex items-center justify-center shrink-0">
            <Building2 className="w-4.5 h-4.5" />
          </div>
          <div>
            <div className="font-display text-xl font-extrabold tabular-nums">{verifiedNgos.length}</div>
            <div className="text-[11px] font-semibold opacity-70">Verified NGOs</div>
          </div>
        </div>
        <div className="surface-card p-4 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-orange-50 text-[#EA580C] dark:bg-[#EA580C]/15 dark:text-[#FDBA74] flex items-center justify-center shrink-0">
            <Truck className="w-4.5 h-4.5" />
          </div>
          <div>
            <div className="font-display text-xl font-extrabold tabular-nums">{onlineRiders.length}</div>
            <div className="text-[11px] font-semibold opacity-70">Online Riders</div>
          </div>
        </div>
      </div>

      {/* Tactical Geo-Radar Surface */}
      <div className="relative rounded-3xl overflow-hidden border border-[#284634] geo-radar-surface text-white shadow-2xl h-[440px] sm:h-[520px]">
        {/* Concentric Radar Rings */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
          {[16, 30, 44].map((r) => (
            <circle
              key={r}
              cx="50"
              cy="50"
              r={r}
              fill="none"
              stroke="rgba(52,211,153,0.18)"
              strokeWidth="0.25"
              strokeDasharray={r === 30 ? '1 1' : undefined}
            />
          ))}
          <line x1="50" y1="0" x2="50" y2="100" stroke="rgba(52,211,153,0.12)" strokeWidth="0.2" />
          <line x1="0" y1="50" x2="100" y2="50" stroke="rgba(52,211,153,0.12)" strokeWidth="0.2" />

          {transitLinks.map((l) => (
            <line
              key={l.key}
              x1={l.x1}
              y1={l.y1}
              x2={l.x2}
              y2={l.y2}
              stroke="#34D399"
              strokeWidth="0.45"
              strokeDasharray="1.4 1.2"
              opacity="0.85"
            />
          ))}
        </svg>

        {/* Rotating Radar Sweep */}
        <div
          className="absolute inset-0 flex items-center justify-center pointer-events-none"
          aria-hidden="true"
        >
          <div
            className="w-[88%] h-[88%] max-w-[460px] max-h-[460px] rounded-full animate-radar-sweep opacity-35"
            style={{
              background:
                'conic-gradient(from 0deg, rgba(16,185,129,0.42) 0deg, rgba(16,185,129,0.0) 58deg, transparent 360deg)',
            }}
          />
        </div>

        {/* Compass & Scale Badges */}
        <div className="absolute top-4 left-4 flex items-center gap-2 z-10">
          <span className="px-3 py-1.5 rounded-xl bg-black/40 backdrop-blur-md border border-[#34D399]/30 font-mono text-[11px] font-bold text-[#34D399] inline-flex items-center gap-1.5">
            <Radar className="w-3.5 h-3.5 animate-pulse" />
            LIVE GEO-RADAR
          </span>
          <span className="px-2.5 py-1.5 rounded-xl bg-black/40 backdrop-blur-md border border-white/15 font-mono text-[11px] text-[#D6F7E8] inline-flex items-center gap-1">
            <Compass className="w-3.5 h-3.5" /> N
          </span>
        </div>

        {/* Range Switcher */}
        <div className="absolute top-4 right-4 z-10 flex items-center gap-1 bg-black/40 backdrop-blur-md border border-white/15 p-1 rounded-xl">
          {[10, 20, 40].map((km) => (
            <button
              key={km}
              type="button"
              onClick={() => setRangeKm(km)}
              className={`px-2.5 py-1 rounded-lg font-mono text-[10px] font-bold transition-colors ${
                rangeKm === km ? 'bg-[#10B981] text-[#072916]' : 'text-[#D6F7E8]/75'
              }`}
            >
              {km}km
            </button>
          ))}
        </div>

        {/* Pulsing User GPS Beacon */}
        <div
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10"
          title="Your location"
        >
          <span className="absolute inset-0 w-6 h-6 -m-1 rounded-full bg-[#34D399] animate-beacon-pulse" />
          <span className="block w-4 h-4 rounded-full bg-[#34D399] border-2 border-[#072916] shadow-[0_0_14px_#34D399]" />
        </div>

        {/* Interactive Pins */}
        {pins.map((pin) => {
          const isSelected = selectedPin?.id === pin.id;
          const colorClass =
            pin.kind === 'DONATION'
              ? pin.urgent
                ? 'bg-[#EA580C] shadow-[0_0_18px_#EA580C]'
                : 'bg-[#F59E0B] shadow-[0_0_14px_#F59E0B]'
              : pin.kind === 'NGO'
              ? 'bg-[#38BDF8] shadow-[0_0_14px_#38BDF8]'
              : 'bg-[#10B981] shadow-[0_0_14px_#10B981]';
          return (
            <button
              key={pin.id}
              type="button"
              onClick={() => setSelectedPin(pin)}
              style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 z-20 w-7 h-7 rounded-full border-2 border-[#072916] flex items-center justify-center transition-transform ${colorClass} ${
                isSelected ? 'scale-125 ring-4 ring-white/40' : 'hover:scale-110'
              }`}
              aria-label={`${pin.kind}: ${pin.label}`}
            >
              {pin.kind === 'DONATION' ? (
                <Package className="w-3.5 h-3.5 text-[#072916]" />
              ) : pin.kind === 'NGO' ? (
                <Building2 className="w-3.5 h-3.5 text-[#072916]" />
              ) : (
                <Truck className="w-3.5 h-3.5 text-[#072916]" />
              )}
            </button>
          );
        })}

        {/* Selected Pin Popover OR Nearest Rescue ETA Bar */}
        <div className="absolute bottom-4 inset-x-4 z-20">
          {selectedPin ? (
            <div className="rounded-2xl bg-[#072916]/92 backdrop-blur-xl border border-[#34D399]/40 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#34D399]">
                  {selectedPin.kind} · {selectedPin.distanceKm.toFixed(1)} km · ~{estimateEtaMinutes(selectedPin.distanceKm)} min ETA
                </span>
                <div className="font-display font-bold text-sm truncate">{selectedPin.label}</div>
                <div className="text-xs text-[#D6F7E8]/75">{selectedPin.sublabel}</div>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={buildGoogleMapsUrl({ lat: selectedPin.lat, lng: selectedPin.lng })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 rounded-xl bg-[#10B981] text-[#072916] text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  {t('route')}
                </a>
                <button
                  type="button"
                  onClick={() => setSelectedPin(null)}
                  className="px-3 py-2 rounded-xl bg-white/10 text-xs font-semibold"
                >
                  Close
                </button>
              </div>
            </div>
          ) : nearestRescue ? (
            <div className="rounded-2xl bg-[#072916]/90 backdrop-blur-xl border border-[#34D399]/35 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#F59E0B]">
                  {t('nearestRescue')} · {nearestRescue.distanceKm.toFixed(1)} km · ~{estimateEtaMinutes(nearestRescue.distanceKm)} min
                </div>
                <div className="font-display font-bold text-sm truncate">{nearestRescue.label}</div>
              </div>
              <a
                href={buildGoogleMapsUrl({ lat: nearestRescue.lat, lng: nearestRescue.lng })}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 rounded-xl bg-[#10B981] hover:bg-[#34D399] text-[#072916] text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Navigation className="w-3.5 h-3.5" />
                {t('route')}
              </a>
            </div>
          ) : (
            <div className="rounded-2xl bg-[#072916]/85 backdrop-blur-xl border border-white/15 px-4 py-3 text-xs text-[#D6F7E8]/80 text-center">
              Geo-Radar active ({rangeKm} km radius) · Legend: Orange = Batch, Blue = NGO, Emerald = Rider
            </div>
          )}
        </div>
      </div>

      {/* Sorted Nearby Donations + NGO Directory */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="surface-card p-5 space-y-3">
          <h2 className="font-display text-base font-bold text-[#072916] dark:text-white flex items-center gap-2">
            <MapPin className="w-4 h-4 text-[#EA580C]" />
            Nearby Active Batches ({activeDonations.length})
          </h2>
          {activeDonations.length === 0 ? (
            <p className="text-xs opacity-70">No active batches on the radar right now.</p>
          ) : (
            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {activeDonations.map((d) => {
                const dist = isValidCoord(d.pickupLocation)
                  ? haversineKm(center, d.pickupLocation).toFixed(1)
                  : '—';
                return (
                  <div
                    key={d.id}
                    className="p-3.5 rounded-xl bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <StatusBadge status={d.status} />
                      <div className="font-bold text-sm truncate mt-1">{d.title}</div>
                      <div className="text-xs opacity-70 truncate">{d.pickupAddress}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono text-xs font-bold text-[#10B981]">{dist} km</div>
                      <a
                        href={buildGoogleMapsUrl(d.pickupLocation, d.pickupAddress)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] font-bold underline text-[#114B29] dark:text-[#34D399]"
                      >
                        Route
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="surface-card p-5 space-y-3">
          <h2 className="font-display text-base font-bold text-[#072916] dark:text-white flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#10B981]" />
            Verified NGO Directory ({verifiedNgos.length})
          </h2>
          {verifiedNgos.length === 0 ? (
            <p className="text-xs opacity-70">No verified NGOs listed yet.</p>
          ) : (
            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {verifiedNgos.map((n) => (
                <div
                  key={n.uid}
                  className="p-3.5 rounded-xl bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-sm truncate">
                      {n.organizationName || n.displayName}
                    </div>
                    <div className="text-xs opacity-70 font-mono">
                      {n.city || 'Regional Hub'} · Radius {n.serviceRadiusKm} km
                    </div>
                  </div>
                  <div className="text-right shrink-0 font-mono text-xs font-bold text-[#114B29] dark:text-[#34D399]">
                    {n.totalMealsSaved} meals
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
