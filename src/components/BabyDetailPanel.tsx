import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Baby,
  Calendar,
  Download,
  Edit3,
  HeartPulse,
  Phone,
  Plus,
  Ruler,
  Scale,
  Save,
  Trash2,
  User,
  X,
} from 'lucide-react';
import {
  deleteSubcollectionDocument,
  saveGrowthMeasurement,
  subscribeBabyData,
  subscribeGenericSubcollection,
  subscribeGrowthMeasurements,
  subscribePmkDailyRecords,
  subscribePmkPhotoVerifications,
  updateBabyProfile,
  updatePmkPhotoVerificationStatus,
  type BabySubcollectionName,
} from '../services/firestoreService';
import type {
  BabyProfile,
  BabyRecord,
  GenericFirestoreDoc,
  GrowthMeasurement,
  PmkDailyRecord,
  PmkPhotoVerification,
} from '../types/kanguru';
import { downloadCsv, formatDateOnly, formatDateTime, formatGender } from '../utils/formatters';
import { FentonGrowthChart } from './FentonGrowthChart';
import { GenericDocsView } from './GenericDocsView';
import { PmkDailyView } from './PmkDailyView';
import { PmkPhotoVerificationView } from './PmkPhotoVerificationView';
import { ScreeningsView } from './ScreeningsView';

type DetailTab = 'profile' | 'growth' | 'pmk_daily' | 'pmk_photo' | 'screenings' | 'pmk_legacy';

interface BabyDetailPanelProps {
  record: BabyRecord;
  onBack: () => void;
  onRequestDeleteRecord: (record: BabyRecord) => void;
}

export function BabyDetailPanel({
  record,
  onBack,
  onRequestDeleteRecord,
}: BabyDetailPanelProps) {
  const [activeTab, setActiveTab] = useState<DetailTab>('profile');

  const [profiles, setProfiles] = useState<BabyProfile[]>([]);
  const [growths, setGrowths] = useState<GrowthMeasurement[]>([]);
  const [pmkDaily, setPmkDaily] = useState<PmkDailyRecord[]>([]);
  const [pmkPhotos, setPmkPhotos] = useState<PmkPhotoVerification[]>([]);
  const [screenings, setScreenings] = useState<GenericFirestoreDoc[]>([]);
  const [pmkSessions, setPmkSessions] = useState<GenericFirestoreDoc[]>([]);

  const [loadingSub, setLoadingSub] = useState(true);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [deletingDocId, setDeletingDocId] = useState<string | null>(null);
  const [updatingPhotoId, setUpdatingPhotoId] = useState<string | null>(null);

  // Edit profile state
  const [editingProfile, setEditingProfile] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({
    babyName: '',
    motherName: '',
    motherPhoneNumber: '',
    gender: 'LAKI_LAKI',
    gestationalAgeWeeks: 32,
    birthWeightGram: 0,
    currentWeightGram: 0,
    birthLengthCm: 0,
    currentLengthCm: 0,
    birthHeadCircumferenceCm: 0,
    currentHeadCircumferenceCm: 0,
  });

  // Add growth measurement state
  const [addingGrowth, setAddingGrowth] = useState(false);
  const [savingGrowth, setSavingGrowth] = useState(false);
  const [growthForm, setGrowthForm] = useState({
    pmaWeeks: 33,
    chronologicalAgeWeeks: 1,
    measurementDateFormatted: '',
    weightGram: 1850,
    lengthCm: 43,
    headCm: 30.5,
  });

  useEffect(() => {
    const handleErr = (err: Error) => {
      setStatusMessage({ type: 'error', text: `Gagal memuat subkoleksi: ${err.message}` });
      setLoadingSub(false);
    };

    const unsubProfile = subscribeBabyData(
      record.id,
      (items) => {
        setProfiles(items);
        setLoadingSub(false);
      },
      handleErr,
    );
    const unsubGrowth = subscribeGrowthMeasurements(record.id, setGrowths, handleErr);
    const unsubPmkDaily = subscribePmkDailyRecords(record.id, setPmkDaily, handleErr);
    const unsubPmkPhotos = subscribePmkPhotoVerifications(record.id, setPmkPhotos, handleErr);
    const unsubScreenings = subscribeGenericSubcollection(
      record.id,
      'screenings',
      setScreenings,
      handleErr,
    );
    const unsubLegacy = subscribeGenericSubcollection(
      record.id,
      'pmk_sessions',
      setPmkSessions,
      handleErr,
    );

    return () => {
      unsubProfile();
      unsubGrowth();
      unsubPmkDaily();
      unsubPmkPhotos();
      unsubScreenings();
      unsubLegacy();
    };
  }, [record.id]);

  const primaryProfile = profiles.find((p) => p.id === 'profile') ?? profiles[0] ?? null;

  function openEditProfile() {
    setProfileForm({
      babyName: primaryProfile?.babyName ?? record.babyName ?? '',
      motherName: primaryProfile?.motherName ?? record.motherName ?? '',
      motherPhoneNumber: primaryProfile?.motherPhoneNumber ?? record.motherPhoneNumber ?? '',
      gender: primaryProfile?.gender ?? 'LAKI_LAKI',
      gestationalAgeWeeks: primaryProfile?.gestationalAgeWeeks ?? 32,
      birthWeightGram: primaryProfile?.birthWeightGram ?? 0,
      currentWeightGram: primaryProfile?.currentWeightGram ?? 0,
      birthLengthCm: primaryProfile?.birthLengthCm ?? 0,
      currentLengthCm: primaryProfile?.currentLengthCm ?? 0,
      birthHeadCircumferenceCm: primaryProfile?.birthHeadCircumferenceCm ?? 0,
      currentHeadCircumferenceCm: primaryProfile?.currentHeadCircumferenceCm ?? 0,
    });
    setEditingProfile(true);
    setStatusMessage(null);
  }

  async function handleSaveProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!primaryProfile) return;
    setSavingProfile(true);
    setStatusMessage(null);
    try {
      await updateBabyProfile(record.id, primaryProfile.id, profileForm);
      setEditingProfile(false);
      setStatusMessage({ type: 'success', text: 'Profil bayi & ibu berhasil diperbarui di Firestore.' });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal memperbarui profil.',
      });
    } finally {
      setSavingProfile(false);
    }
  }

  function openAddGrowth() {
    const latest = growths[growths.length - 1];
    setGrowthForm({
      pmaWeeks: (latest?.pmaWeeks ?? primaryProfile?.gestationalAgeWeeks ?? 32) + 1,
      chronologicalAgeWeeks: (latest?.chronologicalAgeWeeks ?? 0) + 1,
      measurementDateFormatted: new Intl.DateTimeFormat('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }).format(new Date()),
      weightGram: latest?.data?.weight?.value ?? primaryProfile?.currentWeightGram ?? 1800,
      lengthCm: latest?.data?.length?.value ?? primaryProfile?.currentLengthCm ?? 42,
      headCm: latest?.data?.head?.value ?? primaryProfile?.currentHeadCircumferenceCm ?? 30,
    });
    setAddingGrowth(true);
    setStatusMessage(null);
  }

  async function handleSaveGrowth(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSavingGrowth(true);
    setStatusMessage(null);
    try {
      await saveGrowthMeasurement(record.id, growthForm);
      setAddingGrowth(false);
      setStatusMessage({
        type: 'success',
        text: `Pengukuran PMA minggu ${growthForm.pmaWeeks} berhasil disimpan.`,
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menyimpan pengukuran pertumbuhan.',
      });
    } finally {
      setSavingGrowth(false);
    }
  }

  async function handleDeleteSubDoc(subcollection: BabySubcollectionName, docId: string) {
    const ok = window.confirm(`Hapus dokumen "${docId}" dari ${subcollection}?`);
    if (!ok) return;
    setDeletingDocId(docId);
    setStatusMessage(null);
    try {
      await deleteSubcollectionDocument(record.id, subcollection, docId);
      setStatusMessage({ type: 'success', text: `Dokumen "${docId}" berhasil dihapus.` });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menghapus dokumen.',
      });
    } finally {
      setDeletingDocId(null);
    }
  }

  async function handleUpdatePhotoStatus(
    docId: string,
    status: 'PENDING' | 'APPROVED' | 'REJECTED',
  ) {
    setUpdatingPhotoId(docId);
    setStatusMessage(null);
    try {
      await updatePmkPhotoVerificationStatus(record.id, docId, status);
      setStatusMessage({
        type: 'success',
        text: `Status verifikasi foto "${docId}" diperbarui menjadi ${status}.`,
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal memperbarui status verifikasi foto.',
      });
    } finally {
      setUpdatingPhotoId(null);
    }
  }

  const firstInstallDisplay =
    primaryProfile?.firstInstallFormatted ??
    record.firstInstallFormatted ??
    formatDateOnly(primaryProfile?.firstInstallEpochMillis ?? record.firstInstallEpochMillis) ??
    '—';

  function handleExportGrowthCsv() {
    const headers = [
      'Document ID',
      'PMA (Minggu)',
      'Usia Kronologis (Minggu)',
      'Tanggal Pengukuran',
      'Berat (gram)',
      'Panjang (cm)',
      'Lingkar Kepala (cm)',
      'Terakhir Diperbarui',
    ];
    const rows = growths.map((g) => [
      g.id,
      g.pmaWeeks ?? '',
      g.chronologicalAgeWeeks ?? '',
      g.measurementDateFormatted ?? '',
      g.data?.weight?.value ?? '',
      g.data?.length?.value ?? '',
      g.data?.head?.value ?? '',
      formatDateTime(g.updatedAtServer),
    ]);
    const safeName = (record.babyName ?? record.id).replace(/[^a-zA-Z0-9_-]/g, '_');
    downloadCsv(`pertumbuhan_${safeName}.csv`, headers, rows);
  }

  return (
    <section className="detail-shell">
      <div className="detail-top-actions">
        <button type="button" className="btn btn-ghost" onClick={onBack}>
          <ArrowLeft size={16} />
          <span>Kembali ke Daftar</span>
        </button>

        <button
          type="button"
          className="btn btn-danger-outline"
          onClick={() => onRequestDeleteRecord(record)}
        >
          <Trash2 size={15} />
          <span>Hapus Rekam Medis</span>
        </button>
      </div>

      <div className="detail-hero card-surface">
        <div className="detail-hero-main">
          <div className="avatar-circle">
            <Baby size={24} />
          </div>
          <div>
            <div className="detail-title-row">
              <h2 className="detail-title">{primaryProfile?.babyName ?? record.babyName ?? 'Tanpa Nama'}</h2>
              {primaryProfile?.gender && (
                <span className="pill pill-teal">{formatGender(primaryProfile.gender)}</span>
              )}
              {record.environment && (
                <span className="pill pill-slate">{record.environment}</span>
              )}
            </div>
            <div className="detail-meta-row">
              <span>
                <User size={14} /> Ibu: <strong>{primaryProfile?.motherName ?? record.motherName ?? '—'}</strong>
              </span>
              <span>
                <Phone size={14} /> {primaryProfile?.motherPhoneNumber ?? record.motherPhoneNumber ?? '—'}
              </span>
              <span className="mono-inline">ID: {record.id}</span>
            </div>
          </div>
        </div>

        <div className="detail-hero-side">
          <span className="muted-xs">Terakhir Sinkron</span>
          <strong className="sync-time">{formatDateTime(record.updatedAtServer)}</strong>
          <span className="muted-xs">App v{record.appVersion ?? '—'}</span>
        </div>
      </div>

      {statusMessage && (
        <div className={statusMessage.type === 'success' ? 'alert-success' : 'alert-error'}>
          <span>{statusMessage.text}</span>
          <button
            type="button"
            className="alert-close"
            onClick={() => setStatusMessage(null)}
            aria-label="Tutup pesan"
          >
            <X size={15} />
          </button>
        </div>
      )}

      <nav className="tabs-bar" aria-label="Kategori data bayi">
        <button
          type="button"
          className={`tab-btn ${activeTab === 'profile' ? 'active' : ''}`}
          onClick={() => setActiveTab('profile')}
        >
          Profil Bayi
          <span className="tab-count">{profiles.length}</span>
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'growth' ? 'active' : ''}`}
          onClick={() => setActiveTab('growth')}
        >
          Pertumbuhan
          <span className="tab-count">{growths.length}</span>
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'pmk_daily' ? 'active' : ''}`}
          onClick={() => setActiveTab('pmk_daily')}
        >
          Rekam Harian PMK
          <span className="tab-count">{pmkDaily.length}</span>
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'pmk_photo' ? 'active' : ''}`}
          onClick={() => setActiveTab('pmk_photo')}
        >
          Verifikasi Foto PMK
          <span className="tab-count">{pmkPhotos.length}</span>
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'screenings' ? 'active' : ''}`}
          onClick={() => setActiveTab('screenings')}
        >
          Skrining
          <span className="tab-count">{screenings.length}</span>
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'pmk_legacy' ? 'active' : ''}`}
          onClick={() => setActiveTab('pmk_legacy')}
        >
          Sesi PMK (Legacy)
          <span className="tab-count">{pmkSessions.length}</span>
        </button>
      </nav>

      <div className="tab-panel card-surface">
        {activeTab === 'profile' && (
          <div>
            <div className="panel-header">
              <div>
                <h3 className="panel-title">Profil Klinis Bayi & Ibu</h3>
                <p className="muted-sm">
                  Sumber: <code>baby_records/{record.id}/baby_data</code>
                </p>
              </div>
              {primaryProfile && !editingProfile && (
                <button type="button" className="btn btn-secondary" onClick={openEditProfile}>
                  <Edit3 size={15} />
                  <span>Edit Profil</span>
                </button>
              )}
            </div>

            {loadingSub ? (
              <div className="empty-box">Memuat profil bayi...</div>
            ) : !primaryProfile ? (
              <div className="empty-box">Dokumen profil belum ditemukan pada subkoleksi <code>baby_data</code>.</div>
            ) : editingProfile ? (
              <form onSubmit={handleSaveProfile} className="edit-form">
                <div className="form-grid">
                  <div className="field-group">
                    <label className="field-label">Nama Bayi</label>
                    <input
                      className="text-input"
                      value={profileForm.babyName}
                      onChange={(e) => setProfileForm({ ...profileForm, babyName: e.target.value })}
                      required
                    />
                  </div>
                  <div className="field-group">
                    <label className="field-label">Jenis Kelamin</label>
                    <select
                      className="text-input"
                      value={profileForm.gender}
                      onChange={(e) => setProfileForm({ ...profileForm, gender: e.target.value })}
                    >
                      <option value="LAKI_LAKI">Laki-laki (LAKI_LAKI)</option>
                      <option value="PEREMPUAN">Perempuan (PEREMPUAN)</option>
                    </select>
                  </div>
                  <div className="field-group">
                    <label className="field-label">Nama Ibu</label>
                    <input
                      className="text-input"
                      value={profileForm.motherName}
                      onChange={(e) => setProfileForm({ ...profileForm, motherName: e.target.value })}
                      required
                    />
                  </div>
                  <div className="field-group">
                    <label className="field-label">No. HP Ibu</label>
                    <input
                      className="text-input"
                      value={profileForm.motherPhoneNumber}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, motherPhoneNumber: e.target.value })
                      }
                      required
                    />
                  </div>
                  <div className="field-group">
                    <label className="field-label">Usia Gestasi (minggu)</label>
                    <input
                      type="number"
                      className="text-input"
                      value={profileForm.gestationalAgeWeeks}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, gestationalAgeWeeks: Number(e.target.value) })
                      }
                      required
                    />
                  </div>
                  <div className="field-group">
                    <label className="field-label">Berat Lahir (gram)</label>
                    <input
                      type="number"
                      className="text-input"
                      value={profileForm.birthWeightGram}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, birthWeightGram: Number(e.target.value) })
                      }
                      required
                    />
                  </div>
                  <div className="field-group">
                    <label className="field-label">Berat Saat Ini (gram)</label>
                    <input
                      type="number"
                      className="text-input"
                      value={profileForm.currentWeightGram}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, currentWeightGram: Number(e.target.value) })
                      }
                      required
                    />
                  </div>
                  <div className="field-group">
                    <label className="field-label">Panjang Lahir (cm)</label>
                    <input
                      type="number"
                      step="0.1"
                      className="text-input"
                      value={profileForm.birthLengthCm}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, birthLengthCm: Number(e.target.value) })
                      }
                      required
                    />
                  </div>
                  <div className="field-group">
                    <label className="field-label">Panjang Saat Ini (cm)</label>
                    <input
                      type="number"
                      step="0.1"
                      className="text-input"
                      value={profileForm.currentLengthCm}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, currentLengthCm: Number(e.target.value) })
                      }
                      required
                    />
                  </div>
                  <div className="field-group">
                    <label className="field-label">Lingkar Kepala Lahir (cm)</label>
                    <input
                      type="number"
                      step="0.1"
                      className="text-input"
                      value={profileForm.birthHeadCircumferenceCm}
                      onChange={(e) =>
                        setProfileForm({
                          ...profileForm,
                          birthHeadCircumferenceCm: Number(e.target.value),
                        })
                      }
                      required
                    />
                  </div>
                  <div className="field-group">
                    <label className="field-label">Lingkar Kepala Saat Ini (cm)</label>
                    <input
                      type="number"
                      step="0.1"
                      className="text-input"
                      value={profileForm.currentHeadCircumferenceCm}
                      onChange={(e) =>
                        setProfileForm({
                          ...profileForm,
                          currentHeadCircumferenceCm: Number(e.target.value),
                        })
                      }
                      required
                    />
                  </div>
                </div>

                <div className="form-actions">
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => setEditingProfile(false)}
                    disabled={savingProfile}
                  >
                    Batal
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={savingProfile}>
                    <Save size={15} />
                    <span>{savingProfile ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
                  </button>
                </div>
              </form>
            ) : (
              <>
                <div className="metrics-grid">
                  <div className="metric-card">
                    <div className="metric-icon teal">
                      <Calendar size={18} />
                    </div>
                    <div>
                      <span className="metric-label">Tanggal Lahir & Gestasi</span>
                      <strong className="metric-value">
                        {primaryProfile.birthDateFormatted ?? '—'}
                      </strong>
                      <span className="muted-xs">
                        Usia gestasi: {primaryProfile.gestationalAgeWeeks ?? '—'} minggu
                      </span>
                    </div>
                  </div>

                  <div className="metric-card">
                    <div className="metric-icon blue">
                      <Scale size={18} />
                    </div>
                    <div>
                      <span className="metric-label">Berat Badan</span>
                      <strong className="metric-value">
                        {primaryProfile.currentWeightGram ?? '—'} g
                      </strong>
                      <span className="muted-xs">
                        Saat lahir: {primaryProfile.birthWeightGram ?? '—'} g
                      </span>
                    </div>
                  </div>

                  <div className="metric-card">
                    <div className="metric-icon violet">
                      <Ruler size={18} />
                    </div>
                    <div>
                      <span className="metric-label">Panjang Badan</span>
                      <strong className="metric-value">
                        {primaryProfile.currentLengthCm ?? '—'} cm
                      </strong>
                      <span className="muted-xs">
                        Saat lahir: {primaryProfile.birthLengthCm ?? '—'} cm
                      </span>
                    </div>
                  </div>

                  <div className="metric-card">
                    <div className="metric-icon amber">
                      <HeartPulse size={18} />
                    </div>
                    <div>
                      <span className="metric-label">Lingkar Kepala</span>
                      <strong className="metric-value">
                        {primaryProfile.currentHeadCircumferenceCm ?? '—'} cm
                      </strong>
                      <span className="muted-xs">
                        Saat lahir: {primaryProfile.birthHeadCircumferenceCm ?? '—'} cm
                      </span>
                    </div>
                  </div>
                </div>

                <div className="meta-footer-grid">
                  <div>
                    <span className="muted-xs">Baby ID (Lokal / Server)</span>
                    <p className="meta-val">
                      {primaryProfile.babyIdLocal ?? '—'} / {primaryProfile.babyId ?? '—'}
                    </p>
                  </div>
                  <div>
                    <span className="muted-xs">Pertama Kali Install</span>
                    <p className="meta-val">{firstInstallDisplay}</p>
                  </div>
                  <div>
                    <span className="muted-xs">Dibuat di Server</span>
                    <p className="meta-val">{formatDateTime(primaryProfile.createdAtServer)}</p>
                  </div>
                  <div>
                    <span className="muted-xs">Sinkronisasi Terakhir</span>
                    <p className="meta-val">{formatDateTime(primaryProfile.updatedAtServer)}</p>
                  </div>
                  <div>
                    <span className="muted-xs">Environment & Versi App</span>
                    <p className="meta-val">
                      {primaryProfile.environment ?? '—'} (v{primaryProfile.appVersion ?? '—'})
                    </p>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {activeTab === 'growth' && (
          <div>
            <div className="panel-header">
              <div>
                <h3 className="panel-title">Pengukuran Pertumbuhan Terstruktur</h3>
                <p className="muted-sm">
                  Sumber: <code>baby_records/{record.id}/growth_measurements</code>
                </p>
              </div>
              <div className="header-btn-group">
                {growths.length > 0 && (
                  <button type="button" className="btn btn-secondary" onClick={handleExportGrowthCsv}>
                    <Download size={15} />
                    <span>Export CSV</span>
                  </button>
                )}
                {!addingGrowth && (
                  <button type="button" className="btn btn-primary" onClick={openAddGrowth}>
                    <Plus size={15} />
                    <span>Tambah Pengukuran</span>
                  </button>
                )}
              </div>
            </div>

            {addingGrowth && (
              <form onSubmit={handleSaveGrowth} className="inline-add-card">
                <h4 className="section-subtitle" style={{ marginBottom: '0.75rem' }}>
                  Tambah / Perbarui Pengukuran PMA
                </h4>
                <div className="form-grid">
                  <div className="field-group">
                    <label className="field-label">PMA (Minggu)</label>
                    <input
                      type="number"
                      className="text-input"
                      value={growthForm.pmaWeeks}
                      onChange={(e) =>
                        setGrowthForm({ ...growthForm, pmaWeeks: Number(e.target.value) })
                      }
                      required
                    />
                  </div>
                  <div className="field-group">
                    <label className="field-label">Usia Kronologis (Minggu)</label>
                    <input
                      type="number"
                      className="text-input"
                      value={growthForm.chronologicalAgeWeeks}
                      onChange={(e) =>
                        setGrowthForm({
                          ...growthForm,
                          chronologicalAgeWeeks: Number(e.target.value),
                        })
                      }
                      required
                    />
                  </div>
                  <div className="field-group">
                    <label className="field-label">Tanggal Pengukuran</label>
                    <input
                      className="text-input"
                      value={growthForm.measurementDateFormatted}
                      onChange={(e) =>
                        setGrowthForm({
                          ...growthForm,
                          measurementDateFormatted: e.target.value,
                        })
                      }
                      required
                    />
                  </div>
                  <div className="field-group">
                    <label className="field-label">Berat (gram)</label>
                    <input
                      type="number"
                      className="text-input"
                      value={growthForm.weightGram}
                      onChange={(e) =>
                        setGrowthForm({ ...growthForm, weightGram: Number(e.target.value) })
                      }
                      required
                    />
                  </div>
                  <div className="field-group">
                    <label className="field-label">Panjang (cm)</label>
                    <input
                      type="number"
                      step="0.1"
                      className="text-input"
                      value={growthForm.lengthCm}
                      onChange={(e) =>
                        setGrowthForm({ ...growthForm, lengthCm: Number(e.target.value) })
                      }
                      required
                    />
                  </div>
                  <div className="field-group">
                    <label className="field-label">Lingkar Kepala (cm)</label>
                    <input
                      type="number"
                      step="0.1"
                      className="text-input"
                      value={growthForm.headCm}
                      onChange={(e) =>
                        setGrowthForm({ ...growthForm, headCm: Number(e.target.value) })
                      }
                      required
                    />
                  </div>
                </div>
                <div className="form-actions">
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => setAddingGrowth(false)}
                    disabled={savingGrowth}
                  >
                    Batal
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={savingGrowth}>
                    <Save size={15} />
                    <span>{savingGrowth ? 'Menyimpan...' : 'Simpan Pengukuran'}</span>
                  </button>
                </div>
              </form>
            )}

            {growths.length > 0 && (
              <FentonGrowthChart
                record={record}
                profile={primaryProfile}
                measurements={growths}
              />
            )}

            {growths.length === 0 ? (
              <div className="empty-box">
                Belum ada data pengukuran pertumbuhan pada subkoleksi <code>growth_measurements</code>.
              </div>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Dokumen</th>
                      <th>PMA</th>
                      <th>Usia Kronologis</th>
                      <th>Tanggal</th>
                      <th>Berat</th>
                      <th>Panjang</th>
                      <th>Lingkar Kepala</th>
                      <th>Update</th>
                      <th className="text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {growths.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <span className="mono-badge">{item.id}</span>
                        </td>
                        <td>
                          <strong>{item.pmaWeeks ?? '—'} mg</strong>
                        </td>
                        <td>{item.chronologicalAgeWeeks ?? '—'} mg</td>
                        <td>{item.measurementDateFormatted ?? '—'}</td>
                        <td>
                          {item.data?.weight?.value ?? '—'} {item.data?.weight?.unit ?? 'g'}
                        </td>
                        <td>
                          {item.data?.length?.value ?? '—'} {item.data?.length?.unit ?? 'cm'}
                        </td>
                        <td>
                          {item.data?.head?.value ?? '—'} {item.data?.head?.unit ?? 'cm'}
                        </td>
                        <td className="muted-xs">{formatDateTime(item.updatedAtServer)}</td>
                        <td className="text-right">
                          <button
                            type="button"
                            className="btn-icon-danger"
                            onClick={() => handleDeleteSubDoc('growth_measurements', item.id)}
                            disabled={deletingDocId === item.id}
                            title="Hapus pengukuran"
                          >
                            <Trash2 size={15} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'pmk_daily' && (
          <div>
            <div className="panel-header">
              <div>
                <h3 className="panel-title">Rekam Harian PMK (Perawatan Metode Kanguru)</h3>
                <p className="muted-sm">
                  Pemantauan durasi harian PMK dengan indikator target klinis minimal 8 jam (480
                  menit) per hari.
                </p>
              </div>
            </div>
            <PmkDailyView
              babyName={primaryProfile?.babyName ?? record.babyName ?? record.id}
              records={pmkDaily}
              loading={loadingSub}
              deletingId={deletingDocId}
              onDeleteDoc={(docId) => handleDeleteSubDoc('pmk_daily_records', docId)}
            />
          </div>
        )}

        {activeTab === 'pmk_photo' && (
          <div>
            <div className="panel-header">
              <div>
                <h3 className="panel-title">Verifikasi Foto Posisi PMK</h3>
                <p className="muted-sm">
                  Tinjauan foto posisi Perawatan Metode Kanguru beserta status checklist dan
                  verifikasi tenaga kesehatan.
                </p>
              </div>
            </div>
            <PmkPhotoVerificationView
              babyName={primaryProfile?.babyName ?? record.babyName ?? record.id}
              photos={pmkPhotos}
              loading={loadingSub}
              deletingId={deletingDocId}
              updatingId={updatingPhotoId}
              onUpdateStatus={handleUpdatePhotoStatus}
              onDeleteDoc={(docId) => handleDeleteSubDoc('pmk_photo_verification', docId)}
            />
          </div>
        )}

        {activeTab === 'screenings' && (
          <div>
            <div className="panel-header">
              <div>
                <h3 className="panel-title">Data Skrining Medis</h3>
                <p className="muted-sm">
                  Ringkasan skrining wajib dan skrining tambahan pasien untuk tinjauan tenaga
                  kesehatan.
                </p>
              </div>
            </div>
            <ScreeningsView
              babyName={primaryProfile?.babyName ?? record.babyName ?? record.id}
              docs={screenings}
              loading={loadingSub}
              deletingId={deletingDocId}
              onDeleteDoc={(docId) => handleDeleteSubDoc('screenings', docId)}
            />
          </div>
        )}

        {activeTab === 'pmk_legacy' && (
          <div>
            <div className="panel-header">
              <div>
                <h3 className="panel-title">Sesi PMK (Legacy)</h3>
                <p className="muted-sm">
                  Sumber: <code>baby_records/{record.id}/pmk_sessions</code>
                </p>
              </div>
            </div>
            <GenericDocsView
              title="Sesi PMK Legacy"
              emptyDescription="Subkoleksi kompatibilitas untuk versi aplikasi lama (pmk_sessions)."
              docs={pmkSessions}
              loading={loadingSub}
              deletingId={deletingDocId}
              onDelete={(docId) => handleDeleteSubDoc('pmk_sessions', docId)}
            />
          </div>
        )}
      </div>
    </section>
  );
}
