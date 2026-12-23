import { Donation, GeoPoint } from '../types';

export function haversineKm(a: GeoPoint, b: GeoPoint): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat +
    Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function estimateEtaMinutes(distanceKm: number): number {
  const avgSpeedKmh = 22;
  return Math.max(4, Math.round((distanceKm / avgSpeedKmh) * 60));
}

export function isValidCoord(p?: GeoPoint | null): p is GeoPoint {
  return (
    !!p &&
    typeof p.lat === 'number' &&
    typeof p.lng === 'number' &&
    Number.isFinite(p.lat) &&
    Number.isFinite(p.lng) &&
    p.lat >= -90 &&
    p.lat <= 90 &&
    p.lng >= -180 &&
    p.lng <= 180
  );
}

export function buildGoogleMapsUrl(
  destination?: GeoPoint | null,
  fallbackAddress?: string
): string {
  const base = 'https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=';
  if (isValidCoord(destination)) {
    return `${base}${encodeURIComponent(`${destination.lat.toFixed(6)},${destination.lng.toFixed(6)}`)}`;
  }
  if (fallbackAddress && fallbackAddress.trim().length > 0) {
    return `${base}${encodeURIComponent(fallbackAddress.trim())}`;
  }
  return 'https://www.google.com/maps';
}

export function computeSmartMatchScore(
  donation: Donation,
  ngoLocation?: GeoPoint | null,
  maxRadiusKm = 25
): { score: number; distanceKm: number | null } {
  let distanceKm: number | null = null;
  let distanceScore = 60;

  if (isValidCoord(ngoLocation) && isValidCoord(donation.pickupLocation)) {
    distanceKm = haversineKm(ngoLocation, donation.pickupLocation);
    const ratio = Math.min(1, distanceKm / Math.max(1, maxRadiusKm));
    distanceScore = Math.round((1 - ratio) * 100);
  }

  const remainingMs = donation.safeUntil - Date.now();
  const remainingHours = remainingMs / (1000 * 60 * 60);
  let urgencyScore = 50;
  if (donation.isEmergency) urgencyScore = 100;
  else if (donation.isUrgent || remainingHours <= 2) urgencyScore = 92;
  else if (remainingHours <= 4) urgencyScore = 76;
  else urgencyScore = 55;

  const yieldScore = Math.min(100, Math.round((donation.estimatedMeals / 80) * 100));

  const weighted = Math.round(
    distanceScore * 0.45 + urgencyScore * 0.35 + yieldScore * 0.2
  );
  return {
    score: Math.max(12, Math.min(99, weighted)),
    distanceKm,
  };
}
