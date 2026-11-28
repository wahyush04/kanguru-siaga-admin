import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../firebase';
import type {
  BabyProfile,
  BabyProfileUpdateInput,
  BabyRecord,
  GenericFirestoreDoc,
  GrowthMeasurement,
  GrowthMeasurementCreateInput,
  PmkDailyRecord,
  PmkPhotoVerification,
} from '../types/kanguru';
import { toMillis } from '../utils/formatters';

export type BabySubcollectionName =
  | 'baby_data'
  | 'growth_measurements'
  | 'pmk_daily_records'
  | 'pmk_photo_verification'
  | 'screenings'
  | 'pmk_sessions';

export function subscribeBabyRecords(
  onData: (records: BabyRecord[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const colRef = collection(db, 'baby_records');
  return onSnapshot(
    colRef,
    (snapshot) => {
      const records: BabyRecord[] = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...(docSnap.data() as Omit<BabyRecord, 'id'>),
      }));

      records.sort((a, b) => (toMillis(b.updatedAtServer) ?? 0) - (toMillis(a.updatedAtServer) ?? 0));
      onData(records);
    },
    (err) => onError(err),
  );
}

export function subscribeBabyData(
  userDocId: string,
  onData: (profiles: BabyProfile[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const colRef = collection(db, 'baby_records', userDocId, 'baby_data');
  return onSnapshot(
    colRef,
    (snapshot) => {
      const items: BabyProfile[] = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...(docSnap.data() as Omit<BabyProfile, 'id'>),
      }));
      onData(items);
    },
    (err) => onError(err),
  );
}

export function subscribeGrowthMeasurements(
  userDocId: string,
  onData: (items: GrowthMeasurement[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const colRef = collection(db, 'baby_records', userDocId, 'growth_measurements');
  return onSnapshot(
    colRef,
    (snapshot) => {
      const items: GrowthMeasurement[] = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...(docSnap.data() as Omit<GrowthMeasurement, 'id'>),
      }));

      items.sort((a, b) => (a.pmaWeeks ?? 0) - (b.pmaWeeks ?? 0));
      onData(items);
    },
    (err) => onError(err),
  );
}

export function subscribePmkDailyRecords(
  userDocId: string,
  onData: (items: PmkDailyRecord[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const colRef = collection(db, 'baby_records', userDocId, 'pmk_daily_records');
  return onSnapshot(
    colRef,
    (snapshot) => {
      const items: PmkDailyRecord[] = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...(docSnap.data() as Omit<PmkDailyRecord, 'id'>),
      }));

      items.sort((a, b) => {
        const dateB = b.dateEpochMillis ?? toMillis(b.updatedAtServer) ?? 0;
        const dateA = a.dateEpochMillis ?? toMillis(a.updatedAtServer) ?? 0;
        return dateB - dateA;
      });
      onData(items);
    },
    (err) => onError(err),
  );
}

export function subscribePmkPhotoVerifications(
  userDocId: string,
  onData: (items: PmkPhotoVerification[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const colRef = collection(db, 'baby_records', userDocId, 'pmk_photo_verification');
  return onSnapshot(
    colRef,
    (snapshot) => {
      const items: PmkPhotoVerification[] = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...(docSnap.data() as Omit<PmkPhotoVerification, 'id'>),
      }));

      items.sort((a, b) => {
        const dateB = b.photoDateEpochMillis ?? toMillis(b.updatedAtServer) ?? 0;
        const dateA = a.photoDateEpochMillis ?? toMillis(a.updatedAtServer) ?? 0;
        return dateB - dateA;
      });
      onData(items);
    },
    (err) => onError(err),
  );
}

export async function updatePmkPhotoVerificationStatus(
  userDocId: string,
  docId: string,
  verificationStatus: 'PENDING' | 'APPROVED' | 'REJECTED',
): Promise<void> {
  const targetRef = doc(db, 'baby_records', userDocId, 'pmk_photo_verification', docId);
  await updateDoc(targetRef, {
    verificationStatus,
    updatedAtServer: serverTimestamp(),
  });
}

export function subscribeGenericSubcollection(
  userDocId: string,
  subcollection: 'screenings' | 'pmk_sessions',
  onData: (items: GenericFirestoreDoc[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const colRef = collection(db, 'baby_records', userDocId, subcollection);
  return onSnapshot(
    colRef,
    (snapshot) => {
      const items: GenericFirestoreDoc[] = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...(docSnap.data() as Omit<GenericFirestoreDoc, 'id'>),
      }));

      items.sort((a, b) => (toMillis(b.updatedAtServer) ?? 0) - (toMillis(a.updatedAtServer) ?? 0));
      onData(items);
    },
    (err) => onError(err),
  );
}

export async function updateBabyProfile(
  userDocId: string,
  profileDocId: string,
  input: BabyProfileUpdateInput,
): Promise<void> {
  const rootRef = doc(db, 'baby_records', userDocId);
  const profileRef = doc(db, 'baby_records', userDocId, 'baby_data', profileDocId);

  const batch = writeBatch(db);
  batch.update(rootRef, {
    babyName: input.babyName.trim(),
    motherName: input.motherName.trim(),
    motherPhoneNumber: input.motherPhoneNumber.trim(),
    updatedAtServer: serverTimestamp(),
  });
  batch.update(profileRef, {
    babyName: input.babyName.trim(),
    motherName: input.motherName.trim(),
    motherPhoneNumber: input.motherPhoneNumber.trim(),
    gender: input.gender,
    gestationalAgeWeeks: input.gestationalAgeWeeks,
    birthWeightGram: input.birthWeightGram,
    currentWeightGram: input.currentWeightGram,
    birthLengthCm: input.birthLengthCm,
    currentLengthCm: input.currentLengthCm,
    birthHeadCircumferenceCm: input.birthHeadCircumferenceCm,
    currentHeadCircumferenceCm: input.currentHeadCircumferenceCm,
    syncedAtEpochMillis: Date.now(),
    updatedAtServer: serverTimestamp(),
  });

  await batch.commit();
}

export async function saveGrowthMeasurement(
  userDocId: string,
  input: GrowthMeasurementCreateInput,
): Promise<void> {
  const docId = `pma_week_${input.pmaWeeks}`;
  const docRef = doc(db, 'baby_records', userDocId, 'growth_measurements', docId);
  const now = Date.now();

  await setDoc(
    docRef,
    {
      pmaWeeks: input.pmaWeeks,
      chronologicalAgeWeeks: input.chronologicalAgeWeeks,
      measurementDateFormatted: input.measurementDateFormatted.trim(),
      measurementDateEpochMillis: now,
      syncedAtEpochMillis: now,
      data: {
        weight: { value: input.weightGram, unit: 'gram' },
        length: { value: input.lengthCm, unit: 'cm' },
        head: { value: input.headCm, unit: 'cm' },
      },
      updatedAtServer: serverTimestamp(),
    },
    { merge: true },
  );

  // Sync latest weight/length/head to profile if profile exists
  try {
    const profileRef = doc(db, 'baby_records', userDocId, 'baby_data', 'profile');
    await updateDoc(profileRef, {
      currentWeightGram: input.weightGram,
      currentLengthCm: input.lengthCm,
      currentHeadCircumferenceCm: input.headCm,
      updatedAtServer: serverTimestamp(),
    });
  } catch {
    // Ignore if profile doc does not exist
  }
}

export async function deleteSubcollectionDocument(
  userDocId: string,
  subcollection: BabySubcollectionName,
  docId: string,
): Promise<void> {
  const targetRef = doc(db, 'baby_records', userDocId, subcollection, docId);
  await deleteDoc(targetRef);
}

export async function deleteBabyRecordCascade(userDocId: string): Promise<void> {
  const subcollections: BabySubcollectionName[] = [
    'baby_data',
    'growth_measurements',
    'pmk_daily_records',
    'pmk_photo_verification',
    'screenings',
    'pmk_sessions',
  ];

  for (const sub of subcollections) {
    const snap = await getDocs(collection(db, 'baby_records', userDocId, sub));
    if (!snap.empty) {
      const batch = writeBatch(db);
      for (const d of snap.docs) {
        batch.delete(d.ref);
      }
      await batch.commit();
    }
  }

  await deleteDoc(doc(db, 'baby_records', userDocId));
}
