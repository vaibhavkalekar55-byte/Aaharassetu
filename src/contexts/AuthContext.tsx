import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db, googleProvider } from '../services/firebase';
import {
  COLLECTIONS,
  checkIsAdmin,
  createOrUpdateUserProfile,
  isVerifiedAdminEmail,
  updateUserLanguage,
} from '../services/dataService';
import { GeoPoint, LanguageCode, UserProfile, UserRole, VerificationStatus } from '../types';
import { useLanguage } from './LanguageContext';

interface OnboardingInput {
  role: UserRole;
  displayName: string;
  organizationName: string;
  phone: string;
  address: string;
  city: string;
  serviceRadiusKm: number;
  location?: GeoPoint;
}

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  loading: boolean;
  needsOnboarding: boolean;
  authError: string | null;
  isAuthorizedAdmin: boolean;
  signInWithGoogle: () => Promise<void>;
  completeOnboarding: (input: OnboardingInput) => Promise<void>;
  updateProfileFields: (patch: Partial<UserProfile>) => Promise<void>;
  syncLanguage: (lang: LanguageCode) => Promise<void>;
  signOut: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function toEpochMs(val: unknown, fallback = Date.now()): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (val && typeof (val as { toMillis?: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function normalizeUserProfile(uid: string, email: string | null, displayName: string | null, photoURL: string | null, raw: Record<string, unknown>): UserProfile {
  const rawRole = String(raw.role || 'DONOR').toUpperCase();
  const role: UserRole = (['DONOR', 'NGO', 'VOLUNTEER', 'ADMIN'].includes(rawRole) ? rawRole : 'DONOR') as UserRole;
  const rawVer = String(raw.verificationStatus || (role === 'DONOR' || role === 'ADMIN' ? 'APPROVED' : 'PENDING')).toUpperCase();
  const verificationStatus: VerificationStatus = (['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED'].includes(rawVer) ? rawVer : 'PENDING') as VerificationStatus;
  const rawLang = String(raw.language || raw.preferredLanguage || 'en').toLowerCase();
  const language: LanguageCode = (['en', 'kn', 'hi', 'te', 'ta', 'ml', 'mr'].includes(rawLang) ? rawLang : 'en') as LanguageCode;

  const loc = raw.location as { lat?: unknown; lng?: unknown; latitude?: unknown; longitude?: unknown } | undefined;
  const lat = typeof loc?.lat === 'number' ? loc.lat : typeof loc?.latitude === 'number' ? loc.latitude : undefined;
  const lng = typeof loc?.lng === 'number' ? loc.lng : typeof loc?.longitude === 'number' ? loc.longitude : undefined;

  return {
    uid,
    email: String(raw.email || email || ''),
    displayName: String(raw.displayName || raw.name || displayName || 'User'),
    photoURL: String(raw.photoURL || raw.photoUrl || photoURL || ''),
    phone: String(raw.phone || raw.phoneNumber || ''),
    role,
    verificationStatus,
    organizationName: String(raw.organizationName || raw.orgName || ''),
    address: String(raw.address || ''),
    city: String(raw.city || ''),
    serviceRadiusKm: Number(raw.serviceRadiusKm) > 0 ? Number(raw.serviceRadiusKm) : 15,
    ...(lat !== undefined && lng !== undefined ? { location: { lat, lng } } : {}),
    gpsSharingEnabled: typeof raw.gpsSharingEnabled === 'boolean' ? raw.gpsSharingEnabled : true,
    isOnline: Boolean(raw.isOnline),
    language,
    createdAt: toEpochMs(raw.createdAt),
    updatedAt: toEpochMs(raw.updatedAt),
  };
}

export function formatFirebaseError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  const msg = err instanceof Error ? err.message : String(err || '');
  if (code === 'permission-denied' || msg.toLowerCase().includes('insufficient permissions')) {
    return 'Access denied by database permissions. Please ensure you are signed in with a verified Google account and retry.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'This domain is not yet authorized in Firebase Authentication settings.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Your browser blocked the Google Sign-In popup. Please allow popups for this site and try again.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Network connection error while contacting Google Sign-In. Please check your connection and retry.';
  }
  return msg || 'Sign-in or profile setup failed. Please try again.';
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { language, setLanguage } = useLanguage();
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [needsOnboarding, setNeedsOnboarding] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isAuthorizedAdmin, setIsAuthorizedAdmin] = useState<boolean>(false);

  useEffect(() => {
    let unsubProfile: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }

      setFirebaseUser(user);
      if (!user) {
        setProfile(null);
        setNeedsOnboarding(false);
        setIsAuthorizedAdmin(false);
        setLoading(false);
        return;
      }

      const adminFlag = await checkIsAdmin(user.uid, user.email);
      setIsAuthorizedAdmin(adminFlag);

      unsubProfile = onSnapshot(
        doc(db, COLLECTIONS.users, user.uid),
        (snap) => {
          if (snap.exists()) {
            const data = normalizeUserProfile(
              user.uid,
              user.email,
              user.displayName,
              user.photoURL,
              snap.data() as Record<string, unknown>
            );
            setProfile(data);
            setNeedsOnboarding(false);
            setAuthError(null);
            if (data.language && data.language !== language) {
              setLanguage(data.language);
            }
          } else {
            setProfile(null);
            setNeedsOnboarding(true);
          }
          setLoading(false);
        },
        (err) => {
          setAuthError(formatFirebaseError(err));
          setLoading(false);
        }
      );
    });

    return () => {
      unsubAuth();
      if (unsubProfile) unsubProfile();
    };
  }, []);

  const signInWithGoogle = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      const msg = err instanceof Error ? err.message : 'Google Sign-In failed.';
      if (code !== 'auth/popup-closed-by-user' && !msg.includes('popup-closed-by-user')) {
        setAuthError(formatFirebaseError(err));
      }
      throw err;
    }
  };

  const completeOnboarding = async (input: OnboardingInput) => {
    if (!firebaseUser) throw new Error('Not signed in.');
    let role = input.role;
    if (role === 'ADMIN' && !isVerifiedAdminEmail(firebaseUser.email)) {
      role = 'DONOR';
    }
    const verificationStatus: VerificationStatus =
      role === 'DONOR' || role === 'ADMIN' ? 'APPROVED' : 'PENDING';

    const newProfile: UserProfile = {
      uid: firebaseUser.uid,
      email: firebaseUser.email || '',
      displayName: input.displayName.trim() || firebaseUser.displayName || 'User',
      photoURL: firebaseUser.photoURL || '',
      phone: input.phone.trim(),
      role,
      verificationStatus,
      organizationName: input.organizationName.trim(),
      address: input.address.trim(),
      city: input.city.trim(),
      serviceRadiusKm: Math.max(1, Math.min(100, input.serviceRadiusKm || 15)),
      ...(input.location ? { location: input.location } : {}),
      gpsSharingEnabled: true,
      isOnline: false,
      language,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    try {
      await createOrUpdateUserProfile(newProfile);
      setProfile(newProfile);
      setNeedsOnboarding(false);
      setAuthError(null);
    } catch (err: unknown) {
      const friendly = formatFirebaseError(err);
      setAuthError(friendly);
      throw new Error(friendly);
    }
  };

  const updateProfileFields = async (patch: Partial<UserProfile>) => {
    if (!profile) return;
    const merged: UserProfile = {
      ...profile,
      ...patch,
      uid: profile.uid,
      email: profile.email,
      role: profile.role,
      verificationStatus: profile.verificationStatus,
      updatedAt: Date.now(),
    };
    await createOrUpdateUserProfile(merged);
  };

  const syncLanguage = async (lang: LanguageCode) => {
    setLanguage(lang);
    if (firebaseUser) {
      try {
        await updateUserLanguage(firebaseUser.uid, lang);
      } catch {
        // local state already updated
      }
    }
  };

  const signOut = async () => {
    await firebaseSignOut(auth);
    setProfile(null);
    setNeedsOnboarding(false);
  };

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        loading,
        needsOnboarding,
        authError,
        isAuthorizedAdmin,
        signInWithGoogle,
        completeOnboarding,
        updateProfileFields,
        syncLanguage,
        signOut,
        clearAuthError: () => setAuthError(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
