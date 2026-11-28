import { useMemo, useState } from 'react';
import {
  Bell,
  Building2,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  FileCheck2,
  Stethoscope,
  Trash2,
} from 'lucide-react';
import type { GenericFirestoreDoc, ScreeningItem, TimestampLike } from '../types/kanguru';
import { downloadCsv, formatDateOnly, formatDateTime, formatFieldLabel } from '../utils/formatters';

type StatusFilter = 'ALL' | 'COMPLETED' | 'PENDING';

interface ParsedScreeningGroup {
  docId: string;
  groupTitle: string;
  groupDescription: string;
  isEssential: boolean;
  updatedAtServer?: TimestampLike;
  items: { key: string; data: ScreeningItem }[];
}

interface ScreeningsViewProps {
  babyName: string;
  docs: GenericFirestoreDoc[];
  loading: boolean;
  deletingId: string | null;
  onDeleteDoc: (docId: string) => Promise<void>;
}

const ESSENTIAL_ORDER = [
  'screening_neurosonografi',
  'screening_oftamologi',
  'screening_audiologi',
  'screening_tiroid',
];

function isScreeningItemObject(val: unknown): val is ScreeningItem {
  if (!val || typeof val !== 'object' || Array.isArray(val)) return false;
  const obj = val as Record<string, unknown>;
  return (
    'title' in obj ||
    'screeningType' in obj ||
    'isCompleted' in obj ||
    'targetTimingLabel' in obj
  );
}

function parseScreeningDoc(doc: GenericFirestoreDoc): ParsedScreeningGroup {
  const isEssential = doc.id === 'essential_screening';
  const isAdditional = doc.id === 'additional_screening';

  const items: { key: string; data: ScreeningItem }[] = [];

  // 1. Check array fields (prefer `items` over duplicate `additional_screening` array)
  const rawArray = Array.isArray(doc.items)
    ? doc.items
    : Array.isArray(doc.additional_screening)
      ? doc.additional_screening
      : null;

  if (rawArray) {
    const seen = new Set<string>();
    rawArray.forEach((entry, index) => {
      if (!isScreeningItemObject(entry)) return;
      const dedupKey = String(entry.screeningId ?? entry.screeningIdLocal ?? `${entry.title ?? ''}_${index}`);
      if (seen.has(dedupKey)) return;
      seen.add(dedupKey);
      items.push({ key: `${doc.id}_${dedupKey}`, data: entry });
    });
  } else {
    // 2. Check object-map fields (e.g., essential_screening)
    const keys = Object.keys(doc).filter(
      (k) =>
        k !== 'id' &&
        k !== 'updatedAtServer' &&
        k !== 'createdAtServer' &&
        k !== 'syncedAtEpochMillis' &&
        isScreeningItemObject(doc[k]),
    );

    keys.sort((a, b) => {
      const idxA = ESSENTIAL_ORDER.indexOf(a);
      const idxB = ESSENTIAL_ORDER.indexOf(b);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return a.localeCompare(b);
    });

    for (const key of keys) {
      items.push({ key: `${doc.id}_${key}`, data: doc[key] as ScreeningItem });
    }
  }

  return {
    docId: doc.id,
    groupTitle: isEssential
      ? 'Skrining Wajib'
      : isAdditional
        ? 'Skrining Tambahan'
        : formatFieldLabel(doc.id),
    groupDescription: isEssential
      ? 'Skrining rutin yang direkomendasikan untuk bayi prematur / BBLR.'
      : isAdditional
        ? 'Pemeriksaan penunjang atau rujukan spesialis tambahan.'
        : 'Dokumen catatan skrining.',
    isEssential,
    updatedAtServer: doc.updatedAtServer,
    items,
  };
}

function ScreeningCard({ item }: { item: ScreeningItem }) {
  const completed = item.isCompleted === true;
  const targetDate1 = formatDateOnly(item.targetDateEpoch);
  const targetDate2 = formatDateOnly(item.targetDateEpoch2);
  const realizationDate = formatDateOnly(item.realizationDateEpoch);

  const hospital = item.hospitalName?.trim();
  const doctor = item.doctorName?.trim();
  const findings = item.findings?.trim();
  const clinicalResult = item.clinicalResult?.trim();
  const conclusion = item.conclusion?.trim();

  const hasClinicalNotes = Boolean(findings || clinicalResult || conclusion || hospital || doctor);

  return (
    <article className={`screening-card ${completed ? 'completed' : 'pending'}`}>
      <div className="screening-card-top">
        <div className="screening-card-heading">
          {item.categoryBadge && (
            <span className="screening-category">{item.categoryBadge}</span>
          )}
          <h5 className="screening-title">{item.title ?? 'Pemeriksaan Skrining'}</h5>
          {item.clinicOrLab && <p className="screening-clinic">{item.clinicOrLab}</p>}
        </div>

        <span className={`screening-status ${completed ? 'is-done' : 'is-pending'}`}>
          {completed ? <CheckCircle2 size={14} /> : <Clock size={14} />}
          <span>{completed ? 'Selesai' : 'Belum Dilakukan'}</span>
        </span>
      </div>

      <div className="screening-schedule-grid">
        {item.targetTimingLabel && (
          <div className="schedule-cell">
            <span className="schedule-label">
              <CalendarClock size={13} /> Jadwal Anjuran
            </span>
            <strong className="schedule-value">{item.targetTimingLabel}</strong>
          </div>
        )}

        {targetDate1 && (
          <div className="schedule-cell">
            <span className="schedule-label">
              {targetDate2 ? 'Target Tanggal 1' : 'Target Tanggal'}
              {item.isAlarmActive && (
                <span className="alarm-tag" title="Pengingat aktif di aplikasi Android">
                  <Bell size={11} /> Pengingat
                </span>
              )}
            </span>
            <strong className="schedule-value">{targetDate1}</strong>
          </div>
        )}

        {targetDate2 && (
          <div className="schedule-cell">
            <span className="schedule-label">
              Target Tanggal 2
              {item.isAlarm2Active && (
                <span className="alarm-tag" title="Pengingat 2 aktif di aplikasi Android">
                  <Bell size={11} /> Pengingat
                </span>
              )}
            </span>
            <strong className="schedule-value">{targetDate2}</strong>
          </div>
        )}

        <div className="schedule-cell">
          <span className="schedule-label">
            <CalendarCheck size={13} /> Tanggal Realisasi
          </span>
          <strong className={`schedule-value ${realizationDate ? 'text-teal' : 'text-muted'}`}>
            {realizationDate ?? 'Belum direalisasikan'}
          </strong>
        </div>
      </div>

      <div className="screening-clinical-box">
        {hasClinicalNotes ? (
          <div className="clinical-fields">
            {(hospital || doctor) && (
              <div className="clinical-provider-row">
                {hospital && (
                  <span className="provider-pill">
                    <Building2 size={13} /> {hospital}
                  </span>
                )}
                {doctor && (
                  <span className="provider-pill">
                    <Stethoscope size={13} /> {doctor}
                  </span>
                )}
              </div>
            )}

            {findings && (
              <div className="clinical-note-item">
                <span className="clinical-note-label">Temuan Pemeriksaan</span>
                <p className="clinical-note-text">{findings}</p>
              </div>
            )}

            {clinicalResult && (
              <div className="clinical-note-item">
                <span className="clinical-note-label">Hasil Klinis</span>
                <p className="clinical-note-text">{clinicalResult}</p>
              </div>
            )}

            {conclusion && (
              <div className="clinical-note-item">
                <span className="clinical-note-label">Kesimpulan</span>
                <p className="clinical-note-text">{conclusion}</p>
              </div>
            )}
          </div>
        ) : (
          <p className="clinical-empty-note">
            Belum ada catatan hasil pemeriksaan, dokter, atau fasilitas kesehatan yang diinput.
          </p>
        )}
      </div>

      {item.updatedAtServer && (
        <div className="screening-card-footer">
          <span>Diperbarui: {formatDateTime(item.updatedAtServer)}</span>
        </div>
      )}
    </article>
  );
}

export function ScreeningsView({
  babyName,
  docs,
  loading,
  deletingId,
  onDeleteDoc,
}: ScreeningsViewProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');

  const groups = useMemo(() => {
    const parsed = docs.map(parseScreeningDoc);
    // Always display Skrining Wajib before Skrining Tambahan
    parsed.sort((a, b) => {
      if (a.isEssential && !b.isEssential) return -1;
      if (!a.isEssential && b.isEssential) return 1;
      return a.groupTitle.localeCompare(b.groupTitle);
    });
    return parsed;
  }, [docs]);

  const summary = useMemo(() => {
    let total = 0;
    let completed = 0;
    for (const group of groups) {
      for (const item of group.items) {
        total += 1;
        if (item.data.isCompleted) completed += 1;
      }
    }
    const pending = total - completed;
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, pending, percent };
  }, [groups]);

  function handleExportCsv() {
    const headers = [
      'Jenis Skrining',
      'Nama Pemeriksaan',
      'Kategori',
      'Poli / Lab',
      'Status',
      'Jadwal Anjuran',
      'Target Tanggal 1',
      'Target Tanggal 2',
      'Tanggal Realisasi',
      'RS / Faskes',
      'Dokter',
      'Temuan',
      'Hasil Klinis',
      'Kesimpulan',
      'Terakhir Diperbarui',
    ];

    const rows: (string | number | null | undefined)[][] = [];
    for (const group of groups) {
      for (const { data } of group.items) {
        rows.push([
          group.groupTitle,
          data.title ?? '',
          data.categoryBadge ?? '',
          data.clinicOrLab ?? '',
          data.isCompleted ? 'Selesai' : 'Belum Dilakukan',
          data.targetTimingLabel ?? '',
          formatDateOnly(data.targetDateEpoch) ?? '',
          formatDateOnly(data.targetDateEpoch2) ?? '',
          formatDateOnly(data.realizationDateEpoch) ?? '',
          data.hospitalName ?? '',
          data.doctorName ?? '',
          data.findings ?? '',
          data.clinicalResult ?? '',
          data.conclusion ?? '',
          formatDateTime(data.updatedAtServer),
        ]);
      }
    }

    const safeName = babyName.replace(/[^a-zA-Z0-9_-]/g, '_');
    downloadCsv(`skrining_${safeName}.csv`, headers, rows);
  }

  if (loading) {
    return <div className="empty-box">Memuat data skrining pasien...</div>;
  }

  if (groups.length === 0 || summary.total === 0) {
    return (
      <div className="empty-box">
        <ClipboardList size={28} className="empty-icon" />
        <p className="empty-title">Belum ada data skrining</p>
        <p className="muted-sm">
          Data skrining wajib dan tambahan dari aplikasi Android akan otomatis tampil di sini.
        </p>
      </div>
    );
  }

  return (
    <div className="screenings-wrapper">
      <div className="screening-summary-bar">
        <div className="screening-progress-info">
          <div className="screening-progress-head">
            <span className="screening-progress-title">
              <FileCheck2 size={16} /> Progres Skrining Pasien
            </span>
            <strong className="screening-progress-ratio">
              {summary.completed} dari {summary.total} selesai ({summary.percent}%)
            </strong>
          </div>
          <div className="progress-track" role="progressbar" aria-valuenow={summary.percent} aria-valuemin={0} aria-valuemax={100}>
            <div className="progress-fill" style={{ width: `${summary.percent}%` }} />
          </div>
        </div>

        <div className="screening-summary-actions">
          <div className="segmented-control">
            <button
              type="button"
              className={`segmented-btn ${statusFilter === 'ALL' ? 'active' : ''}`}
              onClick={() => setStatusFilter('ALL')}
            >
              Semua ({summary.total})
            </button>
            <button
              type="button"
              className={`segmented-btn ${statusFilter === 'COMPLETED' ? 'active' : ''}`}
              onClick={() => setStatusFilter('COMPLETED')}
            >
              Selesai ({summary.completed})
            </button>
            <button
              type="button"
              className={`segmented-btn ${statusFilter === 'PENDING' ? 'active' : ''}`}
              onClick={() => setStatusFilter('PENDING')}
            >
              Belum ({summary.pending})
            </button>
          </div>

          <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportCsv}>
            <Download size={14} />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {groups.map((group) => {
        const groupCompleted = group.items.filter((i) => i.data.isCompleted).length;
        const visibleItems = group.items.filter(({ data }) => {
          if (statusFilter === 'COMPLETED') return data.isCompleted === true;
          if (statusFilter === 'PENDING') return data.isCompleted !== true;
          return true;
        });

        return (
          <section key={group.docId} className="screening-group">
            <div className="screening-group-header">
              <div>
                <div className="screening-group-title-row">
                  <h4 className="screening-group-title">{group.groupTitle}</h4>
                  <span className="pill pill-teal">
                    {groupCompleted}/{group.items.length} Selesai
                  </span>
                </div>
                <p className="muted-xs">
                  {group.groupDescription}
                  {group.updatedAtServer && ` • Sinkron: ${formatDateTime(group.updatedAtServer)}`}
                </p>
              </div>

              <button
                type="button"
                className="btn-icon-danger"
                onClick={() => onDeleteDoc(group.docId)}
                disabled={deletingId === group.docId}
                title={`Hapus dokumen ${group.groupTitle}`}
              >
                <Trash2 size={15} />
              </button>
            </div>

            {visibleItems.length === 0 ? (
              <div className="screening-empty-filter">
                Tidak ada item skrining pada kategori ini yang sesuai filter status.
              </div>
            ) : (
              <div className="screening-cards-grid">
                {visibleItems.map(({ key, data }) => (
                  <ScreeningCard key={key} item={data} />
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
