import { DonationStatus, FoodCategory, LanguageCode } from '../types';

export const ADMIN_EMAIL = 'vaibhavkalekar55@gmail.com';

export const CO2_KG_PER_FOOD_KG = 2.5;
export const MEALS_PER_KG = 2.5;

export const DEFAULT_CENTER = { lat: 12.9716, lng: 77.5946 }; // Bengaluru fallback center when GPS unavailable

export const TERMINAL_STATUSES: DonationStatus[] = [
  'DISTRIBUTED',
  'CANCELLED',
  'EXPIRED',
];

export const ACTIVE_STATUSES: DonationStatus[] = [
  'AVAILABLE',
  'ACCEPTED',
  'VOLUNTEER_ASSIGNED',
  'PICKUP_IN_PROGRESS',
  'COLLECTED',
  'IN_TRANSIT',
  'DELIVERED',
];

export const RESCUE_STAGES: DonationStatus[] = [
  'AVAILABLE',
  'ACCEPTED',
  'VOLUNTEER_ASSIGNED',
  'PICKUP_IN_PROGRESS',
  'COLLECTED',
  'IN_TRANSIT',
  'DELIVERED',
  'DISTRIBUTED',
];

export const VALID_TRANSITIONS: Record<DonationStatus, DonationStatus[]> = {
  AVAILABLE: ['ACCEPTED', 'CANCELLED', 'EXPIRED'],
  ACCEPTED: ['VOLUNTEER_ASSIGNED', 'AVAILABLE', 'CANCELLED', 'EXPIRED'],
  VOLUNTEER_ASSIGNED: ['PICKUP_IN_PROGRESS', 'ACCEPTED', 'VOLUNTEER_ASSIGNED', 'AVAILABLE', 'CANCELLED', 'EXPIRED'],
  PICKUP_IN_PROGRESS: ['COLLECTED', 'ACCEPTED', 'VOLUNTEER_ASSIGNED', 'CANCELLED', 'EXPIRED'],
  COLLECTED: ['IN_TRANSIT', 'DELIVERED', 'EXPIRED'],
  IN_TRANSIT: ['DELIVERED', 'EXPIRED'],
  DELIVERED: ['DISTRIBUTED'],
  DISTRIBUTED: [],
  CANCELLED: [],
  EXPIRED: [],
};

export const FOOD_CATEGORIES: { id: FoodCategory; label: string; color: string }[] = [
  { id: 'COOKED_MEALS', label: 'Cooked Meals', color: '#10B981' },
  { id: 'BAKERY', label: 'Bakery', color: '#EA580C' },
  { id: 'PRODUCE', label: 'Produce', color: '#1A683B' },
  { id: 'PACKAGED', label: 'Packaged', color: '#F59E0B' },
  { id: 'DAIRY', label: 'Dairy', color: '#34D399' },
  { id: 'BEVERAGES', label: 'Beverages', color: '#059669' },
];

export const CATEGORY_COLOR_MAP: Record<FoodCategory, string> = {
  COOKED_MEALS: '#10B981',
  BAKERY: '#EA580C',
  PRODUCE: '#1A683B',
  PACKAGED: '#F59E0B',
  DAIRY: '#34D399',
  BEVERAGES: '#059669',
};

export const DIETARY_LABELS: Record<string, { label: string; color: string }> = {
  VEG: { label: 'Veg', color: '#10B981' },
  VEGAN: { label: 'Vegan', color: '#059669' },
  JAIN: { label: 'Jain', color: '#F59E0B' },
  NON_VEG: { label: 'Non-Veg', color: '#EA580C' },
};

export const LANGUAGE_OPTIONS: { code: LanguageCode; label: string; native: string }[] = [
  { code: 'en', label: 'English', native: 'English' },
  { code: 'kn', label: 'Kannada', native: 'ಕನ್ನಡ' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी' },
  { code: 'te', label: 'Telugu', native: 'తెలుగు' },
  { code: 'ta', label: 'Tamil', native: 'தமிழ்' },
  { code: 'ml', label: 'Malayalam', native: 'മലയാളം' },
  { code: 'mr', label: 'Marathi', native: 'मराठी' },
];

export const ACHIEVEMENT_BADGES = [
  { id: 'first_rescue', title: 'First Bridge', desc: 'Complete 1 rescue delivery', threshold: 1, tone: 'emerald' },
  { id: 'five_rescues', title: 'Hope Courier', desc: 'Complete 5 rescue deliveries', threshold: 5, tone: 'teal' },
  { id: 'ten_rescues', title: 'Setu Guardian', desc: 'Complete 10 rescue deliveries', threshold: 10, tone: 'amber' },
  { id: 'twentyfive_rescues', title: 'Hunger Champion', desc: 'Complete 25 rescue deliveries', threshold: 25, tone: 'saffron' },
  { id: 'fifty_rescues', title: 'City Lifeline', desc: 'Complete 50 rescue deliveries', threshold: 50, tone: 'gold' },
] as const;

export function canTransition(from: DonationStatus, to: DonationStatus): boolean {
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}

export function getStageIndex(status: DonationStatus): number {
  const idx = RESCUE_STAGES.indexOf(status);
  return idx >= 0 ? idx : 0;
}

export function getProgressPercent(status: DonationStatus): number {
  if (status === 'CANCELLED' || status === 'EXPIRED') return 0;
  const idx = getStageIndex(status);
  return Math.round(((idx + 1) / RESCUE_STAGES.length) * 100);
}
