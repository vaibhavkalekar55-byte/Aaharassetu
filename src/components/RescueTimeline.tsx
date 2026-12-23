import React from 'react';
import { Check, ShieldCheck } from 'lucide-react';
import { Donation, QrVerification } from '../types';
import { formatDateTime } from '../utils/format';

interface RescueTimelineProps {
  donation: Donation;
  verifications: QrVerification[];
}

const STEPS = [
  { key: 'AVAILABLE', label: 'Posted', timeKey: 'createdAt' as const },
  { key: 'ACCEPTED', label: 'NGO Accepted', timeKey: 'acceptedAt' as const },
  { key: 'VOLUNTEER_ASSIGNED', label: 'Rider Assigned', timeKey: 'assignedAt' as const },
  { key: 'PICKUP_IN_PROGRESS', label: 'Pickup En Route', timeKey: 'pickupStartedAt' as const },
  { key: 'COLLECTED', label: 'Pickup QR Verified', timeKey: 'collectedAt' as const },
  { key: 'IN_TRANSIT', label: 'In Transit', timeKey: 'inTransitAt' as const },
  { key: 'DELIVERED', label: 'Delivery QR Verified', timeKey: 'deliveredAt' as const },
  { key: 'DISTRIBUTED', label: 'Distributed', timeKey: 'distributedAt' as const },
];

export const RescueTimeline: React.FC<RescueTimelineProps> = ({ donation, verifications }) => {
  const currentIdx = STEPS.findIndex((s) => s.key === donation.status);
  const logs = verifications.filter((v) => v.donationId === donation.id);

  return (
    <div className="pt-4 mt-4 border-t border-[#DCE8E0] dark:border-[#284634] space-y-4">
      <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#1A683B]/75 dark:text-[#34D399]/80">
        Rescue Journey Timeline
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {STEPS.map((step, i) => {
          const done = currentIdx >= i && donation.status !== 'CANCELLED' && donation.status !== 'EXPIRED';
          const isCurrent = currentIdx === i;
          const ts = donation[step.timeKey];
          return (
            <div
              key={step.key}
              className={`rounded-xl px-3 py-2.5 border text-xs flex items-start gap-2 ${
                done
                  ? 'bg-[#D6F7E8]/45 border-[#10B981]/30 dark:bg-[#10B981]/10 dark:border-[#34D399]/30'
                  : 'bg-[#F4F8F5]/70 border-[#DCE8E0] opacity-60 dark:bg-[#07100B] dark:border-[#284634]'
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 text-[10px] font-bold ${
                  done
                    ? 'bg-[#114B29] text-white dark:bg-[#10B981] dark:text-[#072916]'
                    : 'bg-[#DCE8E0] text-[#114B29] dark:bg-[#284634] dark:text-[#D6F7E8]'
                } ${isCurrent ? 'ring-2 ring-[#10B981]/40' : ''}`}
              >
                {done ? <Check className="w-3 h-3" /> : i + 1}
              </div>
              <div className="min-w-0">
                <div className="font-semibold text-[#072916] dark:text-white leading-tight">
                  {step.label}
                </div>
                <div className="font-mono text-[10px] text-[#1A683B]/75 dark:text-[#D6F7E8]/60 mt-0.5 truncate">
                  {ts ? formatDateTime(ts) : 'Pending'}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {logs.length > 0 && (
        <div className="rounded-xl bg-[#072315] border border-[#284634] p-3.5 text-[#D6F7E8]">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#34D399] mb-2">
            <ShieldCheck className="w-3.5 h-3.5" />
            Immutable QR Audit Trail
          </div>
          <div className="space-y-1.5">
            {logs.map((log) => (
              <div
                key={log.id}
                className="font-mono text-[11px] flex flex-wrap items-center justify-between gap-2 bg-white/5 rounded-lg px-2.5 py-1.5"
              >
                <span>
                  <strong className="text-[#34D399]">{log.type}</strong> · {log.tokenPreview} · by{' '}
                  {log.verifiedByName} ({log.verifiedByRole})
                </span>
                <span className="text-[#D6F7E8]/65">{formatDateTime(log.timestamp)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
