import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, CameraOff, KeyRound, ShieldCheck, Upload } from 'lucide-react';
import { Modal } from './Modal';
import { Donation } from '../types';

interface QrScannerModalProps {
  open: boolean;
  onClose: () => void;
  donation: Donation | null;
  verifyType: 'PICKUP' | 'DELIVERY';
  onVerifyToken: (token: string) => Promise<void>;
}

export const QrScannerModal: React.FC<QrScannerModalProps> = ({
  open,
  onClose,
  donation,
  verifyType,
  onVerifyToken,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualToken, setManualToken] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stopCamera = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (!open) {
      stopCamera();
      setManualToken('');
      setError(null);
      setCameraError(null);
    }
    return () => stopCamera();
  }, [open]);

  const handleSubmitToken = async (raw: string) => {
    const cleaned = raw.trim();
    if (!cleaned || submitting) return;
    setError(null);
    setSubmitting(true);
    stopCamera();
    try {
      await onVerifyToken(cleaned);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const startCamera = async () => {
    setCameraError(null);
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);

      const scanFrame = () => {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (!video || !canvas || !streamRef.current) return;
        if (video.readyState === video.HAVE_ENOUGH_DATA) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(imgData.data, imgData.width, imgData.height);
            if (code?.data) {
              void handleSubmitToken(code.data);
              return;
            }
          }
        }
        rafRef.current = requestAnimationFrame(scanFrame);
      };
      rafRef.current = requestAnimationFrame(scanFrame);
    } catch {
      setCameraError('Camera access unavailable. Upload a QR screenshot or enter the token manually below.');
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = canvasRef.current || document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        const data = ctx.getImageData(0, 0, img.width, img.height);
        const code = jsQR(data.data, data.width, data.height);
        if (code?.data) {
          void handleSubmitToken(code.data);
        } else {
          setError('No readable QR code found in that image.');
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  if (!donation) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Verify ${verifyType === 'PICKUP' ? 'Pickup' : 'Delivery'} QR`}
      subtitle={`${donation.title} · Single-use SHA-256 verification`}
      maxWidth="max-w-md"
    >
      <div className="space-y-4">
        <div className="relative rounded-2xl overflow-hidden bg-[#072315] border border-[#284634] aspect-video flex flex-col items-center justify-center text-white">
          <video
            ref={videoRef}
            className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
            playsInline
            muted
          />
          <canvas ref={canvasRef} className="hidden" />
          {!cameraActive && (
            <div className="flex flex-col items-center gap-3 p-5 text-center">
              <div className="w-12 h-12 rounded-2xl bg-[#10B981]/20 flex items-center justify-center text-[#34D399]">
                <Camera className="w-6 h-6" />
              </div>
              <p className="text-xs text-[#D6F7E8]/80 max-w-xs">
                Use live camera scanning or upload a QR image from your device.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={startCamera}
                  className="px-3.5 py-2 rounded-xl bg-[#10B981] text-[#072916] text-xs font-bold hover:bg-[#34D399] transition-colors inline-flex items-center gap-1.5"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Start Camera
                </button>
                <label className="px-3.5 py-2 rounded-xl bg-white/10 border border-white/20 text-white text-xs font-semibold hover:bg-white/20 cursor-pointer inline-flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" />
                  Upload Image
                  <input type="file" accept="image/*" onChange={handleFileUpload} className="sr-only" />
                </label>
              </div>
            </div>
          )}
          {cameraActive && (
            <button
              type="button"
              onClick={stopCamera}
              className="absolute bottom-3 right-3 px-3 py-1.5 rounded-lg bg-black/70 text-white text-xs font-semibold inline-flex items-center gap-1"
            >
              <CameraOff className="w-3.5 h-3.5" />
              Stop
            </button>
          )}
        </div>

        {cameraError && (
          <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl px-3 py-2">
            {cameraError}
          </p>
        )}

        {error && (
          <p className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-xl px-3 py-2">
            {error}
          </p>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSubmitToken(manualToken);
          }}
          className="space-y-2.5 pt-2 border-t border-[#DCE8E0] dark:border-[#284634]"
        >
          <label className="text-xs font-semibold text-[#114B29] dark:text-[#D6F7E8] flex items-center gap-1.5">
            <KeyRound className="w-3.5 h-3.5" />
            Manual Token Verification
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={manualToken}
              onChange={(e) => setManualToken(e.target.value)}
              placeholder={`AS-${verifyType === 'PICKUP' ? 'PKP' : 'DLV'}-XXXXXX-XXXXXX`}
              className="flex-1 px-3 py-2.5 rounded-xl font-mono text-xs bg-[#F4F8F5] dark:bg-[#07100B] border border-[#DCE8E0] dark:border-[#284634] text-[#072916] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#10B981]/40"
            />
            <button
              type="submit"
              disabled={!manualToken.trim() || submitting}
              className="px-4 py-2.5 rounded-xl bg-[#114B29] text-white dark:bg-[#10B981] dark:text-[#072916] text-xs font-bold hover:opacity-90 disabled:opacity-50 inline-flex items-center gap-1.5 shrink-0"
            >
              <ShieldCheck className="w-4 h-4" />
              {submitting ? 'Checking...' : 'Verify'}
            </button>
          </div>
        </form>
      </div>
    </Modal>
  );
};
