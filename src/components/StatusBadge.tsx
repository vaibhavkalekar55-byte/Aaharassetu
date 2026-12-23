import React from 'react';
import { DonationStatus, VerificationStatus } from '../types';

const STATUS_STYLES: Record<DonationStatus, string> = {
  AVAILABLE: 'bg-[#D6F7E8] text-[#072916] border-[#10B981]/30 dark:bg-[#10B981]/15 dark:text-[#34D399] dark:border-[#34D399]/30',
  ACCEPTED: 'bg-sky-50 text-sky-900 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
  VOLUNTEER_ASSIGNED: 'bg-indigo-50 text-indigo-900 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800',
  PICKUP_IN_PROGRESS: 'bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
  COLLECTED: 'bg-teal-50 text-teal-900 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800',
  IN_TRANSIT: 'bg-orange-50 text-[#9A3412] border-[#EA580C]/30 dark:bg-[#EA580C]/15 dark:text-[#FDBA74] dark:border-[#EA580C]/30',
  DELIVERED: 'bg-emerald-50 text-emerald-900 border-emerald-200 dark:bg-emerald-950/60 dark:text-[#34D399] dark:border-emerald-700',
  DISTRIBUTED: 'bg-[#114B29] text-[#D6F7E8] border-[#114B29] dark:bg-[#10B981]/25 dark:text-[#D6F7E8] dark:border-[#34D399]/40',
  CANCELLED: 'bg-neutral-100 text-neutral-600 border-neutral-200 dark:bg-neutral-900 dark:text-neutral-400 dark:border-neutral-700',
  EXPIRED: 'bg-red-50 text-red-800 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800',
};

const STATUS_LABEL: Record<DonationStatus, string> = {
  AVAILABLE: 'Available',
  ACCEPTED: 'Accepted',
  VOLUNTEER_ASSIGNED: 'Volunteer Assigned',
  PICKUP_IN_PROGRESS: 'Pickup Active',
  COLLECTED: 'Collected',
  IN_TRANSIT: 'In Transit',
  DELIVERED: 'Delivered',
  DISTRIBUTED: 'Distributed',
  CANCELLED: 'Cancelled',
  EXPIRED: 'Expired',
};

export const StatusBadge: React.FC<{ status: DonationStatus }> = ({ status }) => (
  <span
    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold tracking-tight border whitespace-nowrap ${STATUS_STYLES[status]}`}
  >
    <span className="w-1.5 h-1.5 rounded-full bg-current opacity-80" />
    {STATUS_LABEL[status]}
  </span>
);

export const VerificationBadge: React.FC<{ status: VerificationStatus }> = ({ status }) => {
  const styles: Record<VerificationStatus, string> = {
    APPROVED: 'bg-[#D6F7E8] text-[#072916] border-[#10B981]/30 dark:bg-[#10B981]/20 dark:text-[#34D399] dark:border-[#34D399]/30',
    PENDING: 'bg-amber-50 text-amber-900 border-amber-200 dark:bg-[#F59E0B]/15 dark:text-[#FCD34D] dark:border-[#F59E0B]/30',
    REJECTED: 'bg-red-50 text-red-800 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800',
    SUSPENDED: 'bg-red-50 text-red-900 border-red-300 dark:bg-red-950/60 dark:text-red-300 dark:border-red-700',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${styles[status]}`}
    >
      {status === 'APPROVED' ? 'Verified' : status === 'PENDING' ? 'Pending Review' : status}
    </span>
  );
};
