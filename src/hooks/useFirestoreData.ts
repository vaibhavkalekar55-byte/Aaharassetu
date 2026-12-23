import { useEffect, useState } from 'react';
import {
  collection,
  doc,
  onSnapshot,
  query,
  where,
  orderBy,
  limit,
} from 'firebase/firestore';
import { db } from '../services/firebase';
import { COLLECTIONS } from '../services/dataService';
import {
  AdminLog,
  AppNotification,
  Complaint,
  DirectoryEntry,
  DistributionRecord,
  Donation,
  LocationUpdate,
  PlatformConfig,
  QrVerification,
  UserProfile,
} from '../types';

export interface FirestoreDataState {
  donations: Donation[];
  directory: DirectoryEntry[];
  notifications: AppNotification[];
  distributions: DistributionRecord[];
  complaints: Complaint[];
  qrVerifications: QrVerification[];
  locationUpdates: LocationUpdate[];
  adminLogs: AdminLog[];
  platformConfig: PlatformConfig;
  loading: boolean;
  error: string | null;
}

const DEFAULT_CONFIG: PlatformConfig = {
  id: 'global',
  expiryAlertMinutes: 90,
  maxRadiusKm: 25,
  globalEmergencyMode: false,
  updatedAt: 0,
};

export function useFirestoreData(profile: UserProfile | null): FirestoreDataState {
  const [donations, setDonations] = useState<Donation[]>([]);
  const [directory, setDirectory] = useState<DirectoryEntry[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [distributions, setDistributions] = useState<DistributionRecord[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [qrVerifications, setQrVerifications] = useState<QrVerification[]>([]);
  const [locationUpdates, setLocationUpdates] = useState<LocationUpdate[]>([]);
  const [adminLogs, setAdminLogs] = useState<AdminLog[]>([]);
  const [platformConfig, setPlatformConfig] = useState<PlatformConfig>(DEFAULT_CONFIG);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) {
      setDonations([]);
      setDirectory([]);
      setNotifications([]);
      setDistributions([]);
      setComplaints([]);
      setQrVerifications([]);
      setLocationUpdates([]);
      setAdminLogs([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    const unsubs: (() => void)[] = [];

    // Donations listener
    unsubs.push(
      onSnapshot(
        query(collection(db, COLLECTIONS.donations), orderBy('createdAt', 'desc'), limit(200)),
        (snap) => {
          setDonations(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Donation, 'id'>) })));
          setLoading(false);
        },
        (err) => {
          setError(err.message);
          setLoading(false);
        }
      )
    );

    // Public-to-signed-in Directory
    unsubs.push(
      onSnapshot(
        query(collection(db, COLLECTIONS.directory), limit(250)),
        (snap) => {
          setDirectory(snap.docs.map((d) => ({ ...(d.data() as DirectoryEntry), uid: d.id })));
        },
        () => {}
      )
    );

    // Scoped Notifications for current user
    unsubs.push(
      onSnapshot(
        query(
          collection(db, COLLECTIONS.notifications),
          where('userId', '==', profile.uid),
          limit(100)
        ),
        (snap) => {
          const list = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<AppNotification, 'id'>) }))
            .sort((a, b) => b.createdAt - a.createdAt);
          setNotifications(list);
        },
        () => {}
      )
    );

    // Distributions
    unsubs.push(
      onSnapshot(
        query(collection(db, COLLECTIONS.distributions), orderBy('createdAt', 'desc'), limit(150)),
        (snap) => {
          setDistributions(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DistributionRecord, 'id'>) }))
          );
        },
        () => {}
      )
    );

    // Complaints: admin sees all; users see their own
    const complaintsQuery =
      profile.role === 'ADMIN'
        ? query(collection(db, COLLECTIONS.complaints), limit(150))
        : query(
            collection(db, COLLECTIONS.complaints),
            where('reporterId', '==', profile.uid),
            limit(50)
          );
    unsubs.push(
      onSnapshot(
        complaintsQuery,
        (snap) => {
          const list = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<Complaint, 'id'>) }))
            .sort((a, b) => b.createdAt - a.createdAt);
          setComplaints(list);
        },
        () => {}
      )
    );

    // Immutable QR Verification Ledger
    unsubs.push(
      onSnapshot(
        query(collection(db, COLLECTIONS.qrVerifications), orderBy('timestamp', 'desc'), limit(200)),
        (snap) => {
          setQrVerifications(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<QrVerification, 'id'>) }))
          );
        },
        () => {}
      )
    );

    // Live Location Updates
    unsubs.push(
      onSnapshot(
        query(collection(db, COLLECTIONS.locationUpdates), limit(100)),
        (snap) => {
          setLocationUpdates(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LocationUpdate, 'id'>) }))
          );
        },
        () => {}
      )
    );

    // Platform Config
    unsubs.push(
      onSnapshot(
        doc(db, COLLECTIONS.platformConfig, 'global'),
        (snap) => {
          if (snap.exists()) {
            setPlatformConfig({ ...DEFAULT_CONFIG, ...(snap.data() as PlatformConfig) });
          }
        },
        () => {}
      )
    );

    // Admin Logs (admin only)
    if (profile.role === 'ADMIN') {
      unsubs.push(
        onSnapshot(
          query(collection(db, COLLECTIONS.adminLogs), orderBy('timestamp', 'desc'), limit(100)),
          (snap) => {
            setAdminLogs(
              snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdminLog, 'id'>) }))
            );
          },
          () => {}
        )
      );
    }

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [profile?.uid, profile?.role]);

  return {
    donations,
    directory,
    notifications,
    distributions,
    complaints,
    qrVerifications,
    locationUpdates,
    adminLogs,
    platformConfig,
    loading,
    error,
  };
}
