import { useMemo, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  ExternalLink,
  ImageOff,
  Maximize2,
  RotateCcw,
  ShieldCheck,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import type { PmkPhotoVerification } from '../types/kanguru';
import { downloadCsv, formatDateTime } from '../utils/formatters';

type PhotoStatusFilter = 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED';

interface PmkPhotoVerificationViewProps {
  babyName: string;
  photos: PmkPhotoVerification[];
  loading: boolean;
  deletingId: string | null;
  updatingId: string | null;
  onUpdateStatus: (docId: string, status: 'PENDING' | 'APPROVED' | 'REJECTED') => Promise<void>;
  onDeleteDoc: (docId: string) => Promise<void>;
}

function normalizeStatus(status?: string): 'PENDING' | 'APPROVED' | 'REJECTED' {
  const s = (status ?? 'PENDING').trim().toUpperCase();
  if (s === 'APPROVED' || s === 'VERIFIED') return 'APPROVED';
  if (s === 'REJECTED') return 'REJECTED';
  return 'PENDING';
}

function getSafeHttpsUrl(raw?: string): string | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function formatPhotoSource(source?: string): string {
  const s = (source ?? '').trim().toUpperCase();
  if (s === 'CAMERA') return 'Kamera Langsung';
  if (s === 'GALLERY') return 'Galeri';
  if (s === 'CAMERA_OR_GALLERY') return 'Kamera / Galeri';
  return source || 'Tidak diketahui';
}

function getPhotoDateLabel(item: PmkPhotoVerification): string {
  if (item.photoDateFormatted) return item.photoDateFormatted;
  if (item.photoDateEpochMillis) return formatDateTime(item.photoDateEpochMillis);
  return '—';
}

export function PmkPhotoVerificationView({
  babyName,
  photos,
  loading,
  deletingId,
  updatingId,
  onUpdateStatus,
  onDeleteDoc,
}: PmkPhotoVerificationViewProps) {
  const [filter, setFilter] = useState<PhotoStatusFilter>('ALL');
  const [zoomPhoto, setZoomPhoto] = useState<{ url: string; title: string } | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const stats = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    let allMet = 0;

    for (const p of photos) {
      const st = normalizeStatus(p.verificationStatus);
      if (st === 'APPROVED') approved += 1;
      else if (st === 'REJECTED') rejected += 1;
      else pending += 1;
      if (p.checklistAllMet) allMet += 1;
    }

    return {
      total: photos.length,
      pending,
      approved,
      rejected,
      allMet,
    };
  }, [photos]);

  const filteredPhotos = useMemo(() => {
    return photos.filter((p) => {
      if (filter === 'ALL') return true;
      return normalizeStatus(p.verificationStatus) === filter;
    });
  }, [photos, filter]);

  function handleExportCsv() {
    const headers = [
      'Photo ID',
      'Tanggal Foto',
      'Status Verifikasi',
      'Checklist Terpenuhi',
      'Jumlah Checklist',
      'Sumber Foto',
      'Tipe Aset',
      'URL Foto',
      'Terakhir Sinkron',
    ];
    const rows = photos.map((p) => [
      p.photoId ?? p.id,
      getPhotoDateLabel(p),
      normalizeStatus(p.verificationStatus),
      p.checklistAllMet ? 'Ya' : 'Belum',
      p.checklistCompletedCount ?? '',
      formatPhotoSource(p.source),
      p.assetType ?? '',
      p.secureUrl ?? '',
      formatDateTime(p.updatedAtServer),
    ]);
    const safeName = babyName.replace(/[^a-zA-Z0-9_-]/g, '_');
    downloadCsv(`verifikasi_foto_pmk_${safeName}.csv`, headers, rows);
  }

  if (loading) {
    return <div className="empty-box">Memuat data verifikasi foto PMK...</div>;
  }

  if (photos.length === 0) {
    return (
      <div className="empty-box">
        <Camera size={28} className="empty-icon" />
        <p className="empty-title">Belum ada foto verifikasi PMK</p>
        <p className="muted-sm">
          Foto verifikasi posisi Perawatan Metode Kanguru dari aplikasi Android akan otomatis
          tampil di sini.
        </p>
      </div>
    );
  }

  return (
    <div className="pmk-wrapper">
      <div className="pmk-stats-grid">
        <div className="metric-card">
          <div className="metric-icon teal">
            <Camera size={18} />
          </div>
          <div>
            <span className="metric-label">Total Foto Verifikasi</span>
            <strong className="metric-value">{stats.total} foto</strong>
            <span className="muted-xs">Subkoleksi pmk_photo_verification</span>
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-icon amber">
            <Clock size={18} />
          </div>
          <div>
            <span className="metric-label">Menunggu Verifikasi</span>
            <strong className="metric-value">{stats.pending} foto</strong>
            <span className="muted-xs">Status PENDING</span>
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-icon blue">
            <ShieldCheck size={18} />
          </div>
          <div>
            <span className="metric-label">Terverifikasi / Ditolak</span>
            <strong className="metric-value">
              {stats.approved} / {stats.rejected}
            </strong>
            <span className="muted-xs">Disetujui vs Ditolak</span>
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-icon violet">
            <ClipboardCheck size={18} />
          </div>
          <div>
            <span className="metric-label">Checklist Lengkap</span>
            <strong className="metric-value">
              {stats.allMet} / {stats.total} foto
            </strong>
            <span className="muted-xs">Seluruh poin posisi PMK terpenuhi</span>
          </div>
        </div>
      </div>

      <div className="pmk-toolbar">
        <div className="segmented-control">
          <button
            type="button"
            className={`segmented-btn ${filter === 'ALL' ? 'active' : ''}`}
            onClick={() => setFilter('ALL')}
          >
            Semua ({stats.total})
          </button>
          <button
            type="button"
            className={`segmented-btn ${filter === 'PENDING' ? 'active' : ''}`}
            onClick={() => setFilter('PENDING')}
          >
            Menunggu ({stats.pending})
          </button>
          <button
            type="button"
            className={`segmented-btn ${filter === 'APPROVED' ? 'active' : ''}`}
            onClick={() => setFilter('APPROVED')}
          >
            Terverifikasi ({stats.approved})
          </button>
          <button
            type="button"
            className={`segmented-btn ${filter === 'REJECTED' ? 'active' : ''}`}
            onClick={() => setFilter('REJECTED')}
          >
            Ditolak ({stats.rejected})
          </button>
        </div>

        <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportCsv}>
          <Download size={14} />
          <span>Export CSV</span>
        </button>
      </div>

      {filteredPhotos.length === 0 ? (
        <div className="screening-empty-filter">
          Tidak ada foto verifikasi PMK yang sesuai dengan filter status.
        </div>
      ) : (
        <div className="photo-verify-grid">
          {filteredPhotos.map((item) => {
            const status = normalizeStatus(item.verificationStatus);
            const safeUrl = getSafeHttpsUrl(item.secureUrl);
            const isBroken = Boolean(brokenImages[item.id]);
            const isBusy = updatingId === item.id || deletingId === item.id;
            const dateLabel = getPhotoDateLabel(item);

            return (
              <article
                key={item.id}
                className={`photo-verify-card status-${status.toLowerCase()}`}
              >
                <div className="photo-verify-header">
                  <div>
                    <strong className="photo-verify-date">{dateLabel}</strong>
                    <div className="muted-xs">
                      {formatPhotoSource(item.source)}
                      {item.assetType ? ` • ${item.assetType}` : ''}
                    </div>
                  </div>

                  <span
                    className={`screening-status ${
                      status === 'APPROVED'
                        ? 'is-done'
                        : status === 'REJECTED'
                          ? 'is-rejected'
                          : 'is-pending'
                    }`}
                  >
                    {status === 'APPROVED' && <CheckCircle2 size={14} />}
                    {status === 'REJECTED' && <XCircle size={14} />}
                    {status === 'PENDING' && <Clock size={14} />}
                    <span>
                      {status === 'APPROVED'
                        ? 'Terverifikasi'
                        : status === 'REJECTED'
                          ? 'Ditolak'
                          : 'Menunggu'}
                    </span>
                  </span>
                </div>

                <div className="photo-thumb-wrap">
                  {safeUrl && !isBroken ? (
                    <>
                      <img
                        src={safeUrl}
                        alt={`Verifikasi PMK ${dateLabel}`}
                        className="photo-thumb-img"
                        loading="lazy"
                        onError={() =>
                          setBrokenImages((prev) => ({ ...prev, [item.id]: true }))
                        }
                        onClick={() => setZoomPhoto({ url: safeUrl, title: dateLabel })}
                      />
                      <button
                        type="button"
                        className="photo-zoom-btn"
                        onClick={() => setZoomPhoto({ url: safeUrl, title: dateLabel })}
                        title="Perbesar foto"
                      >
                        <Maximize2 size={14} />
                      </button>
                    </>
                  ) : (
                    <div className="photo-thumb-fallback">
                      <ImageOff size={24} />
                      <span>
                        {safeUrl
                          ? 'Foto tidak dapat dimuat (aset privat / URL kedaluwarsa)'
                          : 'URL foto tidak tersedia'}
                      </span>
                    </div>
                  )}
                </div>

                <div className="photo-meta-pills">
                  <span
                    className={`pill ${item.checklistAllMet ? 'pill-teal' : 'pill-amber'}`}
                  >
                    <ClipboardCheck size={12} style={{ marginRight: '0.3rem' }} />
                    {item.checklistCompletedCount ?? 0} poin checklist •{' '}
                    {item.checklistAllMet ? 'Semua Terpenuhi' : 'Belum Lengkap'}
                  </span>
                  {item.photoId && <span className="mono-badge">{item.photoId}</span>}
                </div>

                <div className="photo-actions-bar">
                  <div className="photo-status-actions">
                    {status !== 'APPROVED' && (
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => onUpdateStatus(item.id, 'APPROVED')}
                        disabled={isBusy}
                      >
                        <CheckCircle2 size={14} />
                        <span>Setujui</span>
                      </button>
                    )}
                    {status !== 'REJECTED' && (
                      <button
                        type="button"
                        className="btn btn-sm btn-danger-outline"
                        onClick={() => onUpdateStatus(item.id, 'REJECTED')}
                        disabled={isBusy}
                      >
                        <XCircle size={14} />
                        <span>Tolak</span>
                      </button>
                    )}
                    {status !== 'PENDING' && (
                      <button
                        type="button"
                        className="btn btn-sm btn-secondary"
                        onClick={() => onUpdateStatus(item.id, 'PENDING')}
                        disabled={isBusy}
                        title="Kembalikan ke status Menunggu"
                      >
                        <RotateCcw size={13} />
                        <span>Pending</span>
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    className="btn-icon-danger"
                    onClick={() => onDeleteDoc(item.id)}
                    disabled={isBusy}
                    title="Hapus foto verifikasi"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>

                {item.updatedAtServer && (
                  <div className="screening-card-footer">
                    <span>Sinkron: {formatDateTime(item.updatedAtServer)}</span>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {zoomPhoto && (
        <div
          className="lightbox-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Pratinjau Foto Verifikasi PMK"
          onClick={() => setZoomPhoto(null)}
        >
          <div className="lightbox-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="lightbox-header">
              <div>
                <strong>Foto Verifikasi Posisi PMK</strong>
                <span className="muted-xs" style={{ marginLeft: '0.6rem' }}>
                  {zoomPhoto.title}
                </span>
              </div>
              <div className="header-btn-group">
                <a
                  href={zoomPhoto.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary btn-sm btn-link"
                >
                  <ExternalLink size={14} />
                  <span>Buka Tab Baru</span>
                </a>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setZoomPhoto(null)}
                  aria-label="Tutup pratinjau"
                >
                  <X size={16} />
                </button>
              </div>
            </div>
            <div className="lightbox-body">
              <img src={zoomPhoto.url} alt={zoomPhoto.title} className="lightbox-img" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
