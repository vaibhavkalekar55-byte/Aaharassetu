import React from 'react';
import { Award, Leaf, Printer, ShieldCheck, Users } from 'lucide-react';
import { Modal } from './Modal';
import { Logo } from './Logo';
import { Donation } from '../types';
import { CO2_KG_PER_FOOD_KG } from '../utils/constants';
import { formatKg, formatShortDate, getShortId } from '../utils/format';

interface CertificateModalProps {
  donation: Donation | null;
  onClose: () => void;
}

export const CertificateModal: React.FC<CertificateModalProps> = ({ donation, onClose }) => {
  if (!donation) return null;

  const co2 = formatKg(donation.quantityKg * CO2_KG_PER_FOOD_KG);

  return (
    <Modal
      open={!!donation}
      onClose={onClose}
      title="Digital Certificate of Food Rescue"
      subtitle={`Batch #${getShortId(donation.id)}`}
      maxWidth="max-w-xl"
    >
      <div className="space-y-4">
        <div
          id="printable-area"
          className="relative overflow-hidden rounded-2xl border-2 border-[#114B29]/25 bg-gradient-to-br from-[#F4F8F5] via-white to-[#D6F7E8]/45 p-7 text-[#072916]"
        >
          <div className="flex items-center justify-between gap-4 border-b border-[#DCE8E0] pb-4">
            <Logo size={40} withWordmark />
            <div className="text-right">
              <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#1A683B]">
                Verified Impact Ledger
              </div>
              <div className="font-mono text-xs font-bold text-[#072916]">
                AS-CERT-{getShortId(donation.id)}
              </div>
            </div>
          </div>

          <div className="my-6 text-center space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D6F7E8] text-[#114B29] text-[11px] font-bold uppercase tracking-wider">
              <Award className="w-3.5 h-3.5" />
              Certificate of Nourishment & Climate Action
            </div>
            <p className="text-xs text-[#1A683B]/80 pt-1">This certifies that</p>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#072916]">
              {donation.donorOrg || donation.donorName}
            </h2>
            <p className="text-xs text-[#1A683B]/85 max-w-md mx-auto leading-relaxed">
              rescued <strong className="text-[#072916]">{formatKg(donation.quantityKg)} kg</strong> of safe surplus food
              (<strong className="text-[#072916]">{donation.title}</strong>), delivered through{' '}
              <strong className="text-[#072916]">{donation.acceptedByNgoName || 'Verified NGO Partner'}</strong>.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 my-5">
            <div className="rounded-xl bg-white border border-[#DCE8E0] p-3 text-center">
              <Users className="w-4 h-4 mx-auto text-[#10B981] mb-1" />
              <div className="font-display text-xl font-extrabold tabular-nums">
                {donation.estimatedMeals}
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-wide text-[#1A683B]/70">
                Meals Saved
              </div>
            </div>
            <div className="rounded-xl bg-white border border-[#DCE8E0] p-3 text-center">
              <Leaf className="w-4 h-4 mx-auto text-[#114B29] mb-1" />
              <div className="font-display text-xl font-extrabold tabular-nums">
                {co2} kg
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-wide text-[#1A683B]/70">
                CO₂e Offset
              </div>
            </div>
            <div className="rounded-xl bg-white border border-[#DCE8E0] p-3 text-center">
              <ShieldCheck className="w-4 h-4 mx-auto text-[#EA580C] mb-1" />
              <div className="font-display text-sm font-extrabold mt-1">
                {donation.deliveryQrVerified ? 'QR Verified' : 'Logged'}
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-wide text-[#1A683B]/70">
                Custody
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-[#DCE8E0] text-[11px] text-[#1A683B]/80">
            <span>Issued: {formatShortDate(donation.distributedAt || donation.deliveredAt || donation.createdAt)}</span>
            <span className="font-mono">
              Volunteer: {donation.assignedVolunteerName || 'Direct NGO Pickup'}
            </span>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2 rounded-xl bg-[#114B29] text-white text-sm font-semibold hover:bg-[#1A683B] transition-colors inline-flex items-center gap-2"
          >
            <Printer className="w-4 h-4" />
            Print / Save PDF
          </button>
        </div>
      </div>
    </Modal>
  );
};
