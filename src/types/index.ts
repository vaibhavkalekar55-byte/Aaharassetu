export type UserRole = 'DONOR' | 'NGO' | 'VOLUNTEER' | 'ADMIN';

export type VerificationStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';

export type LanguageCode = 'en' | 'kn' | 'hi' | 'te' | 'ta' | 'ml' | 'mr';

export type DonationStatus =
  | 'AVAILABLE'
  | 'ACCEPTED'
  | 'VOLUNTEER_ASSIGNED'
  | 'PICKUP_IN_PROGRESS'
  | 'COLLECTED'
  | 'IN_TRANSIT'
  | 'DELIVERED'
  | 'DISTRIBUTED'
  | 'CANCELLED'
  | 'EXPIRED';

export type FoodCategory =
  | 'COOKED_MEALS'
  | 'BAKERY'
  | 'PRODUCE'
  | 'PACKAGED'
  | 'DAIRY'
  | 'BEVERAGES';

export type DietaryType = 'VEG' | 'VEGAN' | 'NON_VEG' | 'JAIN';

export type RoutePath =
  | 'dashboard'
  | 'map'
  | 'notifications'
  | 'profile';

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  phone?: string;
  role: UserRole;
  verificationStatus: VerificationStatus;
  organizationName?: string;
  address?: string;
  city?: string;
  serviceRadiusKm: number;
  location?: GeoPoint;
  gpsSharingEnabled: boolean;
  isOnline?: boolean;
  language: LanguageCode;
  createdAt: number;
  updatedAt: number;
}

export interface DirectoryEntry {
  uid: string;
  displayName: string;
  photoURL?: string;
  role: UserRole;
  verificationStatus: VerificationStatus;
  organizationName?: string;
  city?: string;
  serviceRadiusKm: number;
  location?: GeoPoint;
  isOnline?: boolean;
  gpsSharingEnabled?: boolean;
  totalKgRescued: number;
  totalMealsSaved: number;
  totalDeliveries: number;
  beneficiariesServed: number;
  rating: number;
  updatedAt: number;
}

export interface Donation {
  id: string;
  donorId: string;
  donorName: string;
  donorOrg?: string;
  title: string;
  description: string;
  category: FoodCategory;
  dietaryType: DietaryType;
  quantityKg: number;
  estimatedMeals: number;
  photoUrl?: string;
  pickupAddress: string;
  pickupLocation: GeoPoint;
  safeUntil: number;
  isUrgent: boolean;
  isEmergency: boolean;
  status: DonationStatus;
  acceptedByNgoId?: string;
  acceptedByNgoName?: string;
  ngoLocation?: GeoPoint;
  ngoAddress?: string;
  assignedVolunteerId?: string;
  assignedVolunteerName?: string;
  pickupToken: string;
  deliveryToken: string;
  pickupQrVerified: boolean;
  deliveryQrVerified: boolean;
  beneficiariesServed?: number;
  distributionNotes?: string;
  createdAt: number;
  updatedAt: number;
  acceptedAt?: number;
  assignedAt?: number;
  pickupStartedAt?: number;
  collectedAt?: number;
  inTransitAt?: number;
  deliveredAt?: number;
  distributedAt?: number;
  cancelledAt?: number;
  expiredAt?: number;
}

export interface QrVerification {
  id: string;
  donationId: string;
  donationTitle: string;
  type: 'PICKUP' | 'DELIVERY';
  tokenHash: string;
  tokenPreview: string;
  verifiedByUid: string;
  verifiedByName: string;
  verifiedByRole: UserRole;
  timestamp: number;
  location?: GeoPoint;
}

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'DONATION' | 'STATUS' | 'APPROVAL' | 'ALERT' | 'COMPLAINT' | 'EMERGENCY';
  donationId?: string;
  isRead: boolean;
  createdAt: number;
}

export interface DistributionRecord {
  id: string;
  donationId: string;
  donationTitle: string;
  donorId: string;
  ngoId: string;
  ngoName: string;
  volunteerId?: string;
  quantityKg: number;
  mealsServed: number;
  beneficiariesCount: number;
  communityLocation: string;
  notes: string;
  category: FoodCategory;
  createdAt: number;
}

export interface Complaint {
  id: string;
  reporterId: string;
  reporterName: string;
  reporterRole: UserRole;
  donationId?: string;
  subject: string;
  category: 'FOOD_QUALITY' | 'PICKUP_DELAY' | 'QR_ISSUE' | 'ACCOUNT' | 'OTHER';
  description: string;
  status: 'OPEN' | 'INVESTIGATING' | 'RESOLVED';
  resolutionNote?: string;
  resolvedBy?: string;
  createdAt: number;
  updatedAt: number;
}

export interface Review {
  id: string;
  donationId: string;
  authorId: string;
  targetUserId: string;
  rating: number;
  comment: string;
  createdAt: number;
}

export interface LocationUpdate {
  id: string;
  volunteerId: string;
  volunteerName: string;
  donationId?: string;
  lat: number;
  lng: number;
  heading?: number;
  updatedAt: number;
}

export interface AdminLog {
  id: string;
  adminUid: string;
  adminEmail: string;
  action: string;
  targetType: 'USER' | 'DONATION' | 'COMPLAINT' | 'CONFIG';
  targetId: string;
  details: string;
  timestamp: number;
}

export interface PlatformConfig {
  id: string;
  expiryAlertMinutes: number;
  maxRadiusKm: number;
  globalEmergencyMode: boolean;
  updatedAt: number;
  updatedBy?: string;
}

export interface ChatActionSuggestion {
  label: string;
  actionType: 'NAVIGATE' | 'OPEN_CREATE' | 'TOGGLE_ONLINE' | 'EXPORT_CSV' | 'TOGGLE_THEME';
  target?: RoutePath;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  actions?: ChatActionSuggestion[];
}
