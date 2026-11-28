import type { Timestamp } from 'firebase/firestore';

export type TimestampLike = Timestamp | { seconds: number; nanoseconds?: number } | number | null | undefined;

export interface BabyRecord {
  id: string;
  userId?: string;
  babyId?: number;
  babyName?: string;
  motherName?: string;
  motherPhoneNumber?: string;
  environment?: string;
  appVersion?: string;
  firstInstallEpochMillis?: number;
  firstInstallFormatted?: string;
  updatedAtServer?: TimestampLike;
}

export interface BabyProfile {
  id: string;
  babyId?: number;
  babyIdLocal?: number;
  babyName?: string;
  motherName?: string;
  motherPhoneNumber?: string;
  gender?: string;
  birthDateFormatted?: string;
  birthDateEpochMillis?: number;
  gestationalAgeWeeks?: number;
  birthWeightGram?: number;
  currentWeightGram?: number;
  birthLengthCm?: number;
  currentLengthCm?: number;
  birthHeadCircumferenceCm?: number;
  currentHeadCircumferenceCm?: number;
  environment?: string;
  appVersion?: string;
  firstInstallEpochMillis?: number;
  firstInstallFormatted?: string;
  syncedAtEpochMillis?: number;
  createdAtServer?: TimestampLike;
  updatedAtServer?: TimestampLike;
  [key: string]: unknown;
}

export interface GrowthMetric {
  value?: number;
  unit?: string;
}

export interface GrowthMeasurement {
  id: string;
  measurementId?: number;
  measurementIdLocal?: number;
  pmaWeeks?: number;
  chronologicalAgeWeeks?: number;
  measurementDateFormatted?: string;
  measurementDateEpochMillis?: number;
  syncedAtEpochMillis?: number;
  updatedAtServer?: TimestampLike;
  data?: {
    weight?: GrowthMetric;
    length?: GrowthMetric;
    head?: GrowthMetric;
    [key: string]: GrowthMetric | undefined;
  };
  [key: string]: unknown;
}

export interface GenericFirestoreDoc {
  id: string;
  updatedAtServer?: TimestampLike;
  createdAtServer?: TimestampLike;
  [key: string]: unknown;
}

export interface PmkDailyRecord {
  id: string;
  sessionId?: number;
  dateFormatted?: string;
  dateEpochMillis?: number;
  totalDurationMinutes?: number;
  syncedAtEpochMillis?: number;
  updatedAtServer?: TimestampLike;
  [key: string]: unknown;
}

export interface PmkPhotoVerification {
  id: string;
  photoId?: string;
  babyId?: number;
  photoDateEpochMillis?: number;
  photoDateFormatted?: string;
  cloudinaryPublicId?: string;
  cloudinaryFolder?: string;
  assetType?: string;
  secureUrl?: string;
  source?: string;
  checklistCompletedCount?: number;
  checklistAllMet?: boolean;
  verificationStatus?: string;
  syncedAtEpochMillis?: number;
  updatedAtServer?: TimestampLike;
  [key: string]: unknown;
}

export interface ScreeningItem {
  screeningId?: number;
  screeningIdLocal?: number;
  screeningType?: string;
  title?: string;
  categoryBadge?: string;
  clinicOrLab?: string;
  targetTimingLabel?: string;
  targetDateEpoch?: number;
  targetDateEpoch2?: number;
  realizationDateEpoch?: number;
  isAlarmActive?: boolean;
  isAlarm2Active?: boolean;
  isCompleted?: boolean;
  hospitalName?: string;
  doctorName?: string;
  findings?: string;
  clinicalResult?: string;
  conclusion?: string;
  syncedAtEpochMillis?: number;
  updatedAtServer?: TimestampLike;
}

export interface BabyProfileUpdateInput {
  babyName: string;
  motherName: string;
  motherPhoneNumber: string;
  gender: string;
  gestationalAgeWeeks: number;
  birthWeightGram: number;
  currentWeightGram: number;
  birthLengthCm: number;
  currentLengthCm: number;
  birthHeadCircumferenceCm: number;
  currentHeadCircumferenceCm: number;
}

export interface GrowthMeasurementCreateInput {
  pmaWeeks: number;
  chronologicalAgeWeeks: number;
  measurementDateFormatted: string;
  weightGram: number;
  lengthCm: number;
  headCm: number;
}
