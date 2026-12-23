export function formatDateTime(ts?: number): string {
  if (!ts) return '—';
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(ts));
}

export function formatShortDate(ts?: number): string {
  if (!ts) return '—';
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(ts));
}

export function formatTimeAgo(ts?: number): string {
  if (!ts) return '';
  const diffSec = Math.floor((Date.now() - ts) / 1000);
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

export function formatRemaining(safeUntil: number): { label: string; isExpired: boolean; isCritical: boolean } {
  const diffMs = safeUntil - Date.now();
  if (diffMs <= 0) {
    return { label: 'Expired', isExpired: true, isCritical: true };
  }
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) {
    return { label: `${mins}m left`, isExpired: false, isCritical: true };
  }
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hrs < 24) {
    return { label: `${hrs}h ${remMins}m left`, isExpired: false, isCritical: hrs < 2 };
  }
  const days = Math.floor(hrs / 24);
  return { label: `${days}d left`, isExpired: false, isCritical: false };
}

export function generateOpaqueToken(prefix: 'PKP' | 'DLV'): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  return `AS-${prefix}-${hex.slice(0, 6)}-${hex.slice(6, 12)}`;
}

export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function isSafeImageUrl(url?: string | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return true;
  }
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(trimmed)) {
    return true;
  }
  return false;
}

export function formatKg(val: number): string {
  return Number.isInteger(val) ? `${val}` : val.toFixed(1);
}

export function formatNumber(val: number): string {
  return new Intl.NumberFormat().format(Math.round(val));
}

export function getShortId(id: string): string {
  return id.slice(0, 8).toUpperCase();
}
