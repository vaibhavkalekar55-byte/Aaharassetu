import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { CheckCircle2, Copy, Lock, QrCode } from 'lucide-react';
import { Modal } from './Modal';
import { Donation } from '../types';
import { useToast } from './Toast';

interface QrCodeModalProps {
  donation: Donation | null;
  onClose: () => void;
}

export const QrCodeModal: React.FC<QrCodeModalProps> = ({ donation, onClose }) => {
  const { showToast } = useToast();
  const [pickupUrl, setPickupUrl] = useState<string>('');
  const [deliveryUrl, setDeliveryUrl] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'PICKUP' | 'DELIVERY'>('PICKUP');

  useEffect(() => {
    if (!donation) return;
    setActiveTab(donation.pickupQrVerified ? 'DELIVERY' : 'PICKUP');
    QRCode.toDataURL(donation.pickupToken, {
      width: 280,
      margin: 2,
      color: { dark: '#072916', light: '#FFFFFF' },
    })
      .then(setPickupUrl)
      .catch(() => setPickupUrl(''));

    QRCode.toDataURL(donation.deliveryToken, {
      width: 280,
      margin: 2,
      color: { dark: '#114B29', light: '#FFFFFF' },
    })
      .then(setDeliveryUrl)
      .catch(() => setDeliveryUrl(''));
  }, [donation]);

  if (!donation) return null;

  const isPickup = activeTab === 'PICKUP';
  const token = isPickup ? donation.pickupToken : donation.deliveryToken;
  const verified = isPickup ? donation.pickupQrVerified : donation.deliveryQrVerified;
  const qrUrl = isPickup ? pickupUrl : deliveryUrl;

  const copyToken = async () => {
    try {
      await navigator.clipboard.writeText(token);
      showToast('Token copied to clipboard.');
    } catch {
      showToast('Could not copy automatically.', 'error');
    }
  };

  return (
    <Modal
      open={!!donation}
      onClose={onClose}
      title="Chain-of-Custody QR Codes"
      subtitle={`${donation.title} · Single-use opaque tokens`}
      maxWidth="max-w-md"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 p-1 rounded-xl bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634]">
          <button
            type="button"
            onClick={() => setActiveTab('PICKUP')}
            className={`py-2 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${
              isPickup
                ? 'bg-white dark:bg-[#114B29] text-[#072916] dark:text-white shadow-sm'
                : 'text-[#1A683B]/70 dark:text-[#D6F7E8]/60'
            }`}
          >
            {donation.pickupQrVerified && <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" />}
            Pickup QR
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('DELIVERY')}
            className={`py-2 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${
              !isPickup
                ? 'bg-white dark:bg-[#114B29] text-[#072916] dark:text-white shadow-sm'
                : 'text-[#1A683B]/70 dark:text-[#D6F7E8]/60'
            }`}
          >
            {donation.deliveryQrVerified && <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" />}
            Delivery QR
          </button>
        </div>

        <div className="flex flex-col items-center p-5 rounded-2xl bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634]">
          <div className="relative p-3 bg-white rounded-2xl border border-[#DCE8E0] shadow-sm">
            {qrUrl ? (
              <img
                src={qrUrl}
                alt={`${activeTab} QR code for ${donation.title}`}
                className={`w-52 h-52 ${verified ? 'opacity-35 grayscale' : ''}`}
              />
            ) : (
              <div className="w-52 h-52 flex items-center justify-center text-[#114B29]">
                <QrCode className="w-12 h-12 animate-pulse" />
              </div>
            )}
            {verified && (
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <div className="px-3 py-1.5 rounded-full bg-[#114B29] text-[#D6F7E8] text-xs font-bold flex items-center gap-1.5 shadow-lg">
                  <CheckCircle2 className="w-4 h-4 text-[#34D399]" />
                  Verified & Locked
                </div>
              </div>
            )}
          </div>

          <div className="mt-4 w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white dark:bg-[#0F1D15] border border-[#DCE8E0] dark:border-[#284634]">
            <code className="font-mono text-xs font-semibold text-[#072916] dark:text-[#34D399] truncate">
              {token}
            </code>
            <button
              type="button"
              onClick={copyToken}
              className="p-1.5 rounded-lg hover:bg-[#F4F8F5] dark:hover:bg-[#1A683B]/30 text-[#114B29] dark:text-[#34D399] shrink-0"
              aria-label="Copy token"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
          </div>

          <p className="mt-3 text-[11px] text-center text-[#1A683B]/75 dark:text-[#D6F7E8]/65 flex items-center gap-1">
            <Lock className="w-3 h-3 shrink-0" />
            {isPickup
              ? 'Show exclusively to the assigned volunteer at pickup.'
              : 'Show exclusively to the verified NGO at final handover.'}
          </p>
        </div>
      </div>
    </Modal>
  );
};
