import {
  collection,
  doc,
  addDoc,
  setDoc,
  updateDoc,
  getDoc,
  getDocs,
  query,
  where,
  writeBatch,
  runTransaction,
  increment,
} from 'firebase/firestore';
import { db } from './firebase';
import {
  AdminLog,
  AppNotification,
  Complaint,
  DirectoryEntry,
  Donation,
  DonationStatus,
  FoodCategory,
  DietaryType,
  GeoPoint,
  LanguageCode,
  PlatformConfig,
  QrVerification,
  UserProfile,
  UserRole,
  VerificationStatus,
} from '../types';
import { ADMIN_EMAIL, MEALS_PER_KG, canTransition } from '../utils/constants';
import { haversineKm, isValidCoord } from '../utils/geo';
import { generateOpaqueToken, sha256Hex } from '../utils/format';

export const COLLECTIONS = {
  users: 'users',
  directory: 'directory',
  donations: 'donations',
  qrVerifications: 'qr_verifications',
  notifications: 'notifications',
  distributions: 'distributions',
  complaints: 'complaints',
  reviews: 'reviews',
  locationUpdates: 'location_updates',
  adminLogs: 'admin_logs',
  platformConfig: 'platform_config',
  admins: 'admins',
} as const;

export function isVerifiedAdminEmail(email?: string | null): boolean {
  return !!email && email.trim().toLowerCase() === ADMIN_EMAIL.toLowerCase();
}

export async function checkIsAdmin(uid: string, email?: string | null): Promise<boolean> {
  if (isVerifiedAdminEmail(email)) return true;
  try {
    const snap = await getDoc(doc(db, COLLECTIONS.admins, uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function createOrUpdateUserProfile(profile: UserProfile): Promise<void> {
  const now = Date.now();
  const safeRole: UserRole =
    profile.role === 'ADMIN' && !isVerifiedAdminEmail(profile.email)
      ? 'DONOR'
      : profile.role;

  const userRef = doc(db, COLLECTIONS.users, profile.uid);
  const existingUser = await getDoc(userRef);

  if (!existingUser.exists()) {
    const safeVerification: VerificationStatus =
      safeRole === 'DONOR' || (safeRole === 'ADMIN' && isVerifiedAdminEmail(profile.email))
        ? 'APPROVED'
        : 'PENDING';

    const createPayload: UserProfile = {
      ...profile,
      role: safeRole,
      verificationStatus: safeVerification,
      createdAt: profile.createdAt || now,
      updatedAt: now,
    };
    await setDoc(userRef, createPayload);

    const dirPayload: DirectoryEntry = {
      uid: profile.uid,
      displayName: profile.displayName,
      photoURL: profile.photoURL || '',
      role: safeRole,
      verificationStatus: safeVerification,
      organizationName: profile.organizationName || '',
      city: profile.city || '',
      serviceRadiusKm: profile.serviceRadiusKm,
      ...(profile.gpsSharingEnabled && isValidCoord(profile.location) ? { location: profile.location } : {}),
      isOnline: profile.isOnline ?? false,
      gpsSharingEnabled: profile.gpsSharingEnabled,
      totalKgRescued: 0,
      totalMealsSaved: 0,
      totalDeliveries: 0,
      beneficiariesServed: 0,
      rating: 5.0,
      updatedAt: now,
    };
    await setDoc(doc(db, COLLECTIONS.directory, profile.uid), dirPayload, { merge: true });
    return;
  }

  // Existing profile: update ONLY editable non-privileged fields
  const editableUserPatch: Record<string, unknown> = {
    displayName: profile.displayName,
    photoURL: profile.photoURL || '',
    phone: profile.phone || '',
    organizationName: profile.organizationName || '',
    address: profile.address || '',
    city: profile.city || '',
    serviceRadiusKm: profile.serviceRadiusKm,
    gpsSharingEnabled: profile.gpsSharingEnabled,
    language: profile.language,
    updatedAt: now,
  };
  if (isValidCoord(profile.location)) {
    editableUserPatch.location = profile.location;
  }
  await updateDoc(userRef, editableUserPatch);

  const editableDirPatch: Record<string, unknown> = {
    displayName: profile.displayName,
    photoURL: profile.photoURL || '',
    organizationName: profile.organizationName || '',
    city: profile.city || '',
    serviceRadiusKm: profile.serviceRadiusKm,
    gpsSharingEnabled: profile.gpsSharingEnabled,
    updatedAt: now,
  };
  if (profile.gpsSharingEnabled && isValidCoord(profile.location)) {
    editableDirPatch.location = profile.location;
  }
  await updateDoc(doc(db, COLLECTIONS.directory, profile.uid), editableDirPatch).catch(async () => {
    await setDoc(
      doc(db, COLLECTIONS.directory, profile.uid),
      {
        uid: profile.uid,
        role: existingUser.data()?.role || safeRole,
        verificationStatus: existingUser.data()?.verificationStatus || profile.verificationStatus,
        isOnline: profile.isOnline ?? false,
        totalKgRescued: 0,
        totalMealsSaved: 0,
        totalDeliveries: 0,
        beneficiariesServed: 0,
        rating: 5.0,
        ...editableDirPatch,
      },
      { merge: true }
    );
  });
}

export async function updateUserLanguage(uid: string, language: LanguageCode): Promise<void> {
  await updateDoc(doc(db, COLLECTIONS.users, uid), {
    language,
    updatedAt: Date.now(),
  });
}

export async function updateVolunteerPresence(
  uid: string,
  name: string,
  isOnline: boolean,
  location?: GeoPoint,
  gpsSharingEnabled = true,
  activeDonationId?: string
): Promise<void> {
  const now = Date.now();
  const batch = writeBatch(db);
  batch.set(
    doc(db, COLLECTIONS.users, uid),
    {
      isOnline,
      gpsSharingEnabled,
      ...(isValidCoord(location) ? { location } : {}),
      updatedAt: now,
    },
    { merge: true }
  );
  batch.set(
    doc(db, COLLECTIONS.directory, uid),
    {
      isOnline,
      gpsSharingEnabled,
      ...(gpsSharingEnabled && isValidCoord(location) ? { location } : {}),
      updatedAt: now,
    },
    { merge: true }
  );
  if (isOnline && gpsSharingEnabled && isValidCoord(location)) {
    batch.set(
      doc(db, COLLECTIONS.locationUpdates, uid),
      {
        id: uid,
        volunteerId: uid,
        volunteerName: name,
        donationId: activeDonationId || '',
        lat: location.lat,
        lng: location.lng,
        updatedAt: now,
      },
      { merge: true }
    );
  }
  await batch.commit();
}

export interface CreateDonationInput {
  donor: UserProfile;
  title: string;
  description: string;
  category: FoodCategory;
  dietaryType: DietaryType;
  quantityKg: number;
  photoUrl?: string;
  pickupAddress: string;
  pickupLocation: GeoPoint;
  safeUntil: number;
  isUrgent: boolean;
  isEmergency: boolean;
}

export async function createDonation(
  input: CreateDonationInput,
  directoryEntries: DirectoryEntry[]
): Promise<string> {
  if (input.quantityKg <= 0 || !Number.isFinite(input.quantityKg)) {
    throw new Error('Quantity must be a positive number.');
  }
  if (input.safeUntil <= Date.now()) {
    throw new Error('Safe-until time must be in the future.');
  }
  const now = Date.now();
  const estimatedMeals = Math.max(1, Math.round(input.quantityKg * MEALS_PER_KG));
  const pickupToken = generateOpaqueToken('PKP');
  const deliveryToken = generateOpaqueToken('DLV');

  const ref = await addDoc(collection(db, COLLECTIONS.donations), {
    donorId: input.donor.uid,
    donorName: input.donor.displayName,
    donorOrg: input.donor.organizationName || '',
    title: input.title.trim(),
    description: input.description.trim(),
    category: input.category,
    dietaryType: input.dietaryType,
    quantityKg: Number(input.quantityKg.toFixed(1)),
    estimatedMeals,
    photoUrl: input.photoUrl?.trim() || '',
    pickupAddress: input.pickupAddress.trim(),
    pickupLocation: input.pickupLocation,
    safeUntil: input.safeUntil,
    isUrgent: input.isUrgent || input.isEmergency,
    isEmergency: input.isEmergency,
    status: 'AVAILABLE' as DonationStatus,
    pickupToken,
    deliveryToken,
    pickupQrVerified: false,
    deliveryQrVerified: false,
    createdAt: now,
    updatedAt: now,
  });

  // Notify up to 5 nearest verified NGOs
  const verifiedNgos = directoryEntries
    .filter((d) => d.role === 'NGO' && d.verificationStatus === 'APPROVED' && d.uid !== input.donor.uid)
    .map((ngo) => ({
      ngo,
      dist: isValidCoord(ngo.location) ? haversineKm(ngo.location, input.pickupLocation) : 999,
    }))
    .sort((a, b) => a.dist - b.dist)
    .slice(0, 5);

  const batch = writeBatch(db);
  for (const { ngo, dist } of verifiedNgos) {
    const nRef = doc(collection(db, COLLECTIONS.notifications));
    const notif: Omit<AppNotification, 'id'> = {
      userId: ngo.uid,
      title: input.isEmergency ? 'Emergency Food Rescue' : 'New Food Batch Nearby',
      message: `${input.title.trim()} (${input.quantityKg} kg · ~${estimatedMeals} meals)${dist < 900 ? ` · ${dist.toFixed(1)} km away` : ''}`,
      type: input.isEmergency ? 'EMERGENCY' : 'DONATION',
      donationId: ref.id,
      isRead: false,
      createdAt: now,
    };
    batch.set(nRef, notif);
  }
  await batch.commit();

  return ref.id;
}

export async function acceptDonation(donation: Donation, ngo: UserProfile): Promise<void> {
  if (ngo.verificationStatus !== 'APPROVED') {
    throw new Error('Your NGO account is awaiting admin verification.');
  }
  if (donation.safeUntil <= Date.now()) {
    throw new Error('This donation has already expired.');
  }
  if (!canTransition(donation.status, 'ACCEPTED')) {
    throw new Error('This donation is no longer available to accept.');
  }

  const now = Date.now();
  await runTransaction(db, async (tx) => {
    const ref = doc(db, COLLECTIONS.donations, donation.id);
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('Donation not found.');
    const current = snap.data() as Donation;
    if (current.status !== 'AVAILABLE') {
      throw new Error('Donation has already been claimed by another NGO.');
    }
    tx.update(ref, {
      status: 'ACCEPTED' as DonationStatus,
      acceptedByNgoId: ngo.uid,
      acceptedByNgoName: ngo.organizationName || ngo.displayName,
      ngoAddress: ngo.address || ngo.city || '',
      ...(isValidCoord(ngo.location) ? { ngoLocation: ngo.location } : {}),
      acceptedAt: now,
      updatedAt: now,
    });
  });

  await createNotification({
    userId: donation.donorId,
    title: 'Batch Accepted by NGO',
    message: `${ngo.organizationName || ngo.displayName} accepted "${donation.title}".`,
    type: 'STATUS',
    donationId: donation.id,
  });
}

export async function releaseDonation(donation: Donation): Promise<void> {
  if (!canTransition(donation.status, 'AVAILABLE')) {
    throw new Error('Cannot release donation after pickup has started.');
  }
  const now = Date.now();
  await updateDoc(doc(db, COLLECTIONS.donations, donation.id), {
    status: 'AVAILABLE' as DonationStatus,
    acceptedByNgoId: '',
    acceptedByNgoName: '',
    assignedVolunteerId: '',
    assignedVolunteerName: '',
    ngoAddress: '',
    updatedAt: now,
  });
  await createNotification({
    userId: donation.donorId,
    title: 'Batch Returned to Pool',
    message: `"${donation.title}" is available again for nearby verified NGOs.`,
    type: 'STATUS',
    donationId: donation.id,
  });
}

export async function assignVolunteer(
  donation: Donation,
  volunteer: DirectoryEntry
): Promise<void> {
  if (!['ACCEPTED', 'VOLUNTEER_ASSIGNED', 'PICKUP_IN_PROGRESS'].includes(donation.status)) {
    throw new Error('Volunteer cannot be assigned at this stage.');
  }
  const now = Date.now();
  await updateDoc(doc(db, COLLECTIONS.donations, donation.id), {
    status: 'VOLUNTEER_ASSIGNED' as DonationStatus,
    assignedVolunteerId: volunteer.uid,
    assignedVolunteerName: volunteer.displayName,
    assignedAt: now,
    updatedAt: now,
  });

  await Promise.all([
    createNotification({
      userId: volunteer.uid,
      title: 'New Pickup Assignment',
      message: `Pickup "${donation.title}" (${donation.quantityKg} kg) from ${donation.pickupAddress}.`,
      type: 'STATUS',
      donationId: donation.id,
    }),
    createNotification({
      userId: donation.donorId,
      title: 'Volunteer Assigned',
      message: `${volunteer.displayName} is assigned to pick up "${donation.title}".`,
      type: 'STATUS',
      donationId: donation.id,
    }),
  ]);
}

export async function startPickup(donation: Donation): Promise<void> {
  if (!canTransition(donation.status, 'PICKUP_IN_PROGRESS')) {
    throw new Error('Invalid status transition to Pickup In Progress.');
  }
  await updateDoc(doc(db, COLLECTIONS.donations, donation.id), {
    status: 'PICKUP_IN_PROGRESS' as DonationStatus,
    pickupStartedAt: Date.now(),
    updatedAt: Date.now(),
  });
}

export async function declineTask(donation: Donation): Promise<void> {
  if (!canTransition(donation.status, 'ACCEPTED')) {
    throw new Error('Cannot decline task at this stage.');
  }
  await updateDoc(doc(db, COLLECTIONS.donations, donation.id), {
    status: 'ACCEPTED' as DonationStatus,
    assignedVolunteerId: '',
    assignedVolunteerName: '',
    updatedAt: Date.now(),
  });
  if (donation.acceptedByNgoId) {
    await createNotification({
      userId: donation.acceptedByNgoId,
      title: 'Volunteer Declined Task',
      message: `Please reassign a volunteer for "${donation.title}".`,
      type: 'ALERT',
      donationId: donation.id,
    });
  }
}

export async function verifyQrCode(
  donation: Donation,
  type: 'PICKUP' | 'DELIVERY',
  scannedToken: string,
  actor: UserProfile
): Promise<void> {
  const normalized = scannedToken.trim().toUpperCase();
  const expected = (type === 'PICKUP' ? donation.pickupToken : donation.deliveryToken).toUpperCase();
  if (!normalized || normalized !== expected) {
    throw new Error(`Invalid ${type.toLowerCase()} QR token. Please scan the exact code from the donor batch.`);
  }

  const nextStatus: DonationStatus = type === 'PICKUP' ? 'COLLECTED' : 'DELIVERED';
  if (!canTransition(donation.status, nextStatus)) {
    throw new Error(`Cannot verify ${type.toLowerCase()} QR when status is ${donation.status}.`);
  }

  const now = Date.now();
  const tokenHash = await sha256Hex(`${donation.id}:${type}:${normalized}`);
  const tokenPreview = `${normalized.slice(0, 7)}••••${normalized.slice(-4)}`;

  await runTransaction(db, async (tx) => {
    const dRef = doc(db, COLLECTIONS.donations, donation.id);
    const snap = await tx.get(dRef);
    if (!snap.exists()) throw new Error('Donation not found.');
    const cur = snap.data() as Donation;
    if (type === 'PICKUP' && cur.pickupQrVerified) {
      throw new Error('Pickup QR token has already been used.');
    }
    if (type === 'DELIVERY' && cur.deliveryQrVerified) {
      throw new Error('Delivery QR token has already been used.');
    }
    tx.update(dRef, {
      status: nextStatus,
      ...(type === 'PICKUP'
        ? { pickupQrVerified: true, collectedAt: now }
        : { deliveryQrVerified: true, deliveredAt: now }),
      updatedAt: now,
    });
    const vRef = doc(collection(db, COLLECTIONS.qrVerifications));
    const entry: Omit<QrVerification, 'id'> = {
      donationId: donation.id,
      donationTitle: donation.title,
      type,
      tokenHash,
      tokenPreview,
      verifiedByUid: actor.uid,
      verifiedByName: actor.displayName,
      verifiedByRole: actor.role,
      timestamp: now,
      ...(isValidCoord(actor.location) ? { location: actor.location } : {}),
    };
    tx.set(vRef, entry);
  });

  // Auto-stop volunteer live GPS sharing on delivery completion
  if (type === 'DELIVERY' && donation.assignedVolunteerId) {
    try {
      await setDoc(
        doc(db, COLLECTIONS.locationUpdates, donation.assignedVolunteerId),
        { donationId: '', updatedAt: now },
        { merge: true }
      );
    } catch {
      // non-fatal
    }
  }

  await createNotification({
    userId: donation.donorId,
    title: type === 'PICKUP' ? 'Pickup QR Verified' : 'Delivery QR Verified',
    message: `"${donation.title}" passed ${type.toLowerCase()} verification by ${actor.displayName}.`,
    type: 'STATUS',
    donationId: donation.id,
  });
}

export async function markInTransit(donation: Donation): Promise<void> {
  if (!canTransition(donation.status, 'IN_TRANSIT')) {
    throw new Error('Verify Pickup QR before marking In Transit.');
  }
  await updateDoc(doc(db, COLLECTIONS.donations, donation.id), {
    status: 'IN_TRANSIT' as DonationStatus,
    inTransitAt: Date.now(),
    updatedAt: Date.now(),
  });
}

export async function logDistributionProof(
  donation: Donation,
  ngo: UserProfile,
  beneficiariesCount: number,
  communityLocation: string,
  notes: string
): Promise<void> {
  if (donation.status !== 'DELIVERED') {
    throw new Error('Distribution proof can only be logged after Delivery QR is verified.');
  }
  if (beneficiariesCount <= 0) {
    throw new Error('Beneficiaries count must be positive.');
  }

  const now = Date.now();
  await runTransaction(db, async (tx) => {
    const dRef = doc(db, COLLECTIONS.donations, donation.id);
    const snap = await tx.get(dRef);
    if (!snap.exists()) throw new Error('Donation not found.');
    const cur = snap.data() as Donation;
    if (cur.status !== 'DELIVERED') {
      throw new Error('Donation is no longer awaiting distribution proof.');
    }

    tx.update(dRef, {
      status: 'DISTRIBUTED' as DonationStatus,
      beneficiariesServed: beneficiariesCount,
      distributionNotes: notes.trim(),
      distributedAt: now,
      updatedAt: now,
    });

    const distRef = doc(collection(db, COLLECTIONS.distributions));
    tx.set(distRef, {
      donationId: donation.id,
      donationTitle: donation.title,
      donorId: donation.donorId,
      ngoId: ngo.uid,
      ngoName: ngo.organizationName || ngo.displayName,
      volunteerId: donation.assignedVolunteerId || '',
      quantityKg: donation.quantityKg,
      mealsServed: donation.estimatedMeals,
      beneficiariesCount,
      communityLocation: communityLocation.trim(),
      notes: notes.trim(),
      category: donation.category,
      createdAt: now,
    });

    tx.set(
      doc(db, COLLECTIONS.directory, donation.donorId),
      {
        totalKgRescued: increment(donation.quantityKg),
        totalMealsSaved: increment(donation.estimatedMeals),
        totalDeliveries: increment(1),
        updatedAt: now,
      },
      { merge: true }
    );

    tx.set(
      doc(db, COLLECTIONS.directory, ngo.uid),
      {
        totalKgRescued: increment(donation.quantityKg),
        totalMealsSaved: increment(donation.estimatedMeals),
        beneficiariesServed: increment(beneficiariesCount),
        totalDeliveries: increment(1),
        updatedAt: now,
      },
      { merge: true }
    );

    if (donation.assignedVolunteerId) {
      tx.set(
        doc(db, COLLECTIONS.directory, donation.assignedVolunteerId),
        {
          totalKgRescued: increment(donation.quantityKg),
          totalMealsSaved: increment(donation.estimatedMeals),
          totalDeliveries: increment(1),
          updatedAt: now,
        },
        { merge: true }
      );
    }
  });

  await createNotification({
    userId: donation.donorId,
    title: 'Distribution Completed!',
    message: `${donation.estimatedMeals} meals from "${donation.title}" reached ${beneficiariesCount} beneficiaries.`,
    type: 'STATUS',
    donationId: donation.id,
  });
}

export async function cancelDonation(donation: Donation): Promise<void> {
  if (!canTransition(donation.status, 'CANCELLED')) {
    throw new Error('This batch can no longer be cancelled.');
  }
  await updateDoc(doc(db, COLLECTIONS.donations, donation.id), {
    status: 'CANCELLED' as DonationStatus,
    cancelledAt: Date.now(),
    updatedAt: Date.now(),
  });
}

export async function expireDonationAdmin(
  donation: Donation,
  admin: UserProfile
): Promise<void> {
  if (!canTransition(donation.status, 'EXPIRED')) {
    throw new Error('Terminal donation cannot be expired.');
  }
  const now = Date.now();
  await updateDoc(doc(db, COLLECTIONS.donations, donation.id), {
    status: 'EXPIRED' as DonationStatus,
    expiredAt: now,
    updatedAt: now,
  });
  await logAdminAction(admin, 'EXPIRE_DONATION', 'DONATION', donation.id, `Marked "${donation.title}" expired.`);
}

export async function updateUserVerificationAdmin(
  targetUid: string,
  targetName: string,
  status: VerificationStatus,
  admin: UserProfile
): Promise<void> {
  const now = Date.now();
  const batch = writeBatch(db);
  batch.set(doc(db, COLLECTIONS.users, targetUid), { verificationStatus: status, updatedAt: now }, { merge: true });
  batch.set(doc(db, COLLECTIONS.directory, targetUid), { verificationStatus: status, updatedAt: now }, { merge: true });
  await batch.commit();

  await Promise.all([
    createNotification({
      userId: targetUid,
      title: `Account Status: ${status}`,
      message:
        status === 'APPROVED'
          ? 'Your AaharaSetu account has been verified. You can now access full mission controls.'
          : `Your account status has been updated to ${status} by the administrator.`,
      type: 'APPROVAL',
    }),
    logAdminAction(admin, `USER_${status}`, 'USER', targetUid, `Set ${targetName} to ${status}.`),
  ]);
}

export async function submitComplaint(input: {
  reporter: UserProfile;
  subject: string;
  category: Complaint['category'];
  description: string;
  donationId?: string;
}): Promise<string> {
  const now = Date.now();
  const ref = await addDoc(collection(db, COLLECTIONS.complaints), {
    reporterId: input.reporter.uid,
    reporterName: input.reporter.displayName,
    reporterRole: input.reporter.role,
    donationId: input.donationId?.trim() || '',
    subject: input.subject.trim(),
    category: input.category,
    description: input.description.trim(),
    status: 'OPEN',
    createdAt: now,
    updatedAt: now,
  });
  return ref.id;
}

export async function updateComplaintAdmin(
  complaint: Complaint,
  nextStatus: Complaint['status'],
  resolutionNote: string,
  admin: UserProfile
): Promise<void> {
  const now = Date.now();
  await updateDoc(doc(db, COLLECTIONS.complaints, complaint.id), {
    status: nextStatus,
    resolutionNote: resolutionNote.trim(),
    resolvedBy: admin.email,
    updatedAt: now,
  });
  await Promise.all([
    createNotification({
      userId: complaint.reporterId,
      title: `Issue ${nextStatus === 'RESOLVED' ? 'Resolved' : 'Updated'}`,
      message: resolutionNote.trim() || `Your ticket "${complaint.subject}" is now ${nextStatus}.`,
      type: 'COMPLAINT',
      donationId: complaint.donationId || undefined,
    }),
    logAdminAction(
      admin,
      `COMPLAINT_${nextStatus}`,
      'COMPLAINT',
      complaint.id,
      `${complaint.subject}: ${resolutionNote.trim()}`
    ),
  ]);
}

export async function savePlatformConfigAdmin(
  config: Pick<PlatformConfig, 'expiryAlertMinutes' | 'maxRadiusKm' | 'globalEmergencyMode'>,
  admin: UserProfile
): Promise<void> {
  const now = Date.now();
  await setDoc(
    doc(db, COLLECTIONS.platformConfig, 'global'),
    {
      id: 'global',
      expiryAlertMinutes: config.expiryAlertMinutes,
      maxRadiusKm: config.maxRadiusKm,
      globalEmergencyMode: config.globalEmergencyMode,
      updatedAt: now,
      updatedBy: admin.email,
    },
    { merge: true }
  );
  await logAdminAction(
    admin,
    'UPDATE_CONFIG',
    'CONFIG',
    'global',
    `Expiry=${config.expiryAlertMinutes}m, MaxRadius=${config.maxRadiusKm}km, Emergency=${config.globalEmergencyMode}`
  );
}

export async function createNotification(
  input: Omit<AppNotification, 'id' | 'isRead' | 'createdAt'>
): Promise<void> {
  try {
    await addDoc(collection(db, COLLECTIONS.notifications), {
      ...input,
      isRead: false,
      createdAt: Date.now(),
    });
  } catch {
    // Non-blocking if recipient rules restrict cross-user writes
  }
}

export async function markNotificationRead(id: string): Promise<void> {
  await updateDoc(doc(db, COLLECTIONS.notifications, id), { isRead: true });
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  const q = query(
    collection(db, COLLECTIONS.notifications),
    where('userId', '==', userId),
    where('isRead', '==', false)
  );
  const snap = await getDocs(q);
  if (snap.empty) return;
  const batch = writeBatch(db);
  snap.docs.forEach((d) => batch.update(d.ref, { isRead: true }));
  await batch.commit();
}

export async function logAdminAction(
  admin: UserProfile,
  action: string,
  targetType: AdminLog['targetType'],
  targetId: string,
  details: string
): Promise<void> {
  try {
    await addDoc(collection(db, COLLECTIONS.adminLogs), {
      adminUid: admin.uid,
      adminEmail: admin.email,
      action,
      targetType,
      targetId,
      details,
      timestamp: Date.now(),
    });
  } catch {
    // non-fatal
  }
}
