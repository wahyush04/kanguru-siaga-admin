import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Clock,
  Download,
  HeartHandshake,
  Target,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import type { PmkDailyRecord } from '../types/kanguru';
import {
  downloadCsv,
  formatDateOnly,
  formatDateTime,
  formatDurationMinutes,
} from '../utils/formatters';

const PMK_TARGET_MINUTES = 480; // 8 jam

type TargetFilter = 'ALL' | 'MET' | 'UNMET';

interface PmkDailyViewProps {
  babyName: string;
  records: PmkDailyRecord[];
  loading: boolean;
  deletingId: string | null;
  onDeleteDoc: (docId: string) => Promise<void>;
}

function getRecordDateLabel(record: PmkDailyRecord): string {
  return record.dateFormatted ?? formatDateOnly(record.dateEpochMillis) ?? record.id;
}

function getMinutes(record: PmkDailyRecord): number {
  return typeof record.totalDurationMinutes === 'number' && !Number.isNaN(record.totalDurationMinutes)
    ? Math.max(0, Math.round(record.totalDurationMinutes))
    : 0;
}

function PmkDurationChart({ records }: { records: PmkDailyRecord[] }) {
  // Take up to 14 latest days and display oldest -> newest left-to-right
  const recent = useMemo(() => [...records].slice(0, 14).reverse(), [records]);

  const maxMinutes = Math.max(
    PMK_TARGET_MINUTES * 1.15,
    ...recent.map((r) => getMinutes(r) * 1.1),
  );

  const width = 640;
  const height = 200;
  const padLeft = 50;
  const padRight = 24;
  const padTop = 24;
  const padBottom = 34;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const targetY = padTop + innerH - (PMK_TARGET_MINUTES / maxMinutes) * innerH;
  const slotW = innerW / Math.max(recent.length, 1);
  const barW = Math.min(44, Math.max(18, slotW * 0.52));

  return (
    <div className="chart-card">
      <div className="chart-header">
        <div>
          <h4 className="section-subtitle">Grafik Durasi Harian PMK</h4>
          <p className="muted-sm">
            Garis putus-putus menandakan target minimal <strong>8 jam (480 menit)</strong> per hari
          </p>
        </div>
        <div className="pmk-legend">
          <span className="legend-item">
            <span className="legend-swatch done" /> ≥ 8 jam (Terpenuhi)
          </span>
          <span className="legend-item">
            <span className="legend-swatch pending" /> &lt; 8 jam (Belum)
          </span>
        </div>
      </div>

      <div className="chart-svg-wrap">
        <svg viewBox={`0 0 ${width} ${height}`} className="chart-svg" role="img" aria-label="Grafik durasi harian PMK">
          {[0, 240, 480].map((tickMin) => {
            const y = padTop + innerH - (tickMin / maxMinutes) * innerH;
            const isTarget = tickMin === PMK_TARGET_MINUTES;
            return (
              <g key={tickMin}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke={isTarget ? '#0f766e' : '#e2e8f0'}
                  strokeWidth={isTarget ? 1.5 : 1}
                  strokeDasharray={isTarget ? '6 4' : '3 3'}
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="11"
                  fontWeight={isTarget ? '700' : '400'}
                  fill={isTarget ? '#0f766e' : '#64748b'}
                >
                  {tickMin / 60}j
                </text>
              </g>
            );
          })}

          <text
            x={width - padRight}
            y={targetY - 6}
            textAnchor="end"
            fontSize="10.5"
            fontWeight="600"
            fill="#0f766e"
          >
            Target 8 jam
          </text>

          {recent.map((rec, idx) => {
            const mins = getMinutes(rec);
            const isMet = mins >= PMK_TARGET_MINUTES;
            const rawBarH = (mins / maxMinutes) * innerH;
            const barH = mins > 0 ? Math.max(4, rawBarH) : 2;
            const cx = padLeft + slotW * idx + slotW / 2;
            const x = cx - barW / 2;
            const y = padTop + innerH - barH;
            const label = getRecordDateLabel(rec).replace(/\s20\d{2}$/, '');
            const hoursLabel =
              mins >= 60 ? `${(mins / 60).toFixed(1).replace(/\.0$/, '')}j` : `${mins}m`;

            return (
              <g key={rec.id}>
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={barH}
                  rx="5"
                  fill={isMet ? '#059669' : '#f59e0b'}
                />
                <text
                  x={cx}
                  y={Math.max(14, y - 6)}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="600"
                  fill="#0f172a"
                >
                  {hoursLabel}
                </text>
                <text x={cx} y={height - 10} textAnchor="middle" fontSize="11" fill="#64748b">
                  {label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

export function PmkDailyView({
  babyName,
  records,
  loading,
  deletingId,
  onDeleteDoc,
}: PmkDailyViewProps) {
  const [filter, setFilter] = useState<TargetFilter>('ALL');

  const stats = useMemo(() => {
    const totalDays = records.length;
    let metCount = 0;
    let sumMinutes = 0;
    let maxMinutes = 0;

    for (const r of records) {
      const m = getMinutes(r);
      sumMinutes += m;
      if (m > maxMinutes) maxMinutes = m;
      if (m >= PMK_TARGET_MINUTES) metCount += 1;
    }

    const unmetCount = totalDays - metCount;
    const compliancePct = totalDays > 0 ? Math.round((metCount / totalDays) * 100) : 0;
    const avgMinutes = totalDays > 0 ? Math.round(sumMinutes / totalDays) : 0;

    return { totalDays, metCount, unmetCount, compliancePct, avgMinutes, maxMinutes };
  }, [records]);

  const filteredRecords = useMemo(() => {
    return records.filter((rec) => {
      const isMet = getMinutes(rec) >= PMK_TARGET_MINUTES;
      if (filter === 'MET') return isMet;
      if (filter === 'UNMET') return !isMet;
      return true;
    });
  }, [records, filter]);

  function handleExportCsv() {
    const headers = [
      'Tanggal',
      'Total Durasi (Menit)',
      'Total Durasi (Format)',
      'Capaian Target 8 Jam (%)',
      'Status Target (>= 8 Jam)',
      'Terakhir Sinkron',
    ];
    const rows = records.map((rec) => {
      const mins = getMinutes(rec);
      const isMet = mins >= PMK_TARGET_MINUTES;
      const pct = Math.min(100, Math.round((mins / PMK_TARGET_MINUTES) * 100));
      return [
        getRecordDateLabel(rec),
        mins,
        formatDurationMinutes(mins),
        `${pct}%`,
        isMet ? 'Target Terpenuhi' : 'Target Belum Terpenuhi',
        formatDateTime(rec.updatedAtServer),
      ];
    });
    const safeName = babyName.replace(/[^a-zA-Z0-9_-]/g, '_');
    downloadCsv(`pmk_harian_${safeName}.csv`, headers, rows);
  }

  if (loading) {
    return <div className="empty-box">Memuat data rekam harian PMK...</div>;
  }

  if (records.length === 0) {
    return (
      <div className="empty-box">
        <HeartHandshake size={28} className="empty-icon" />
        <p className="empty-title">Belum ada data Rekam Harian PMK</p>
        <p className="muted-sm">
          Catatan durasi Perawatan Metode Kanguru harian dari aplikasi Android akan otomatis tampil
          di sini.
        </p>
      </div>
    );
  }

  return (
    <div className="pmk-wrapper">
      <div className="pmk-stats-grid">
        <div className="metric-card">
          <div className="metric-icon teal">
            <CalendarDays size={18} />
          </div>
          <div>
            <span className="metric-label">Total Hari Tercatat</span>
            <strong className="metric-value">{stats.totalDays} hari</strong>
            <span className="muted-xs">Target klinis: ≥ 8 jam / hari</span>
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-icon blue">
            <Target size={18} />
          </div>
          <div>
            <span className="metric-label">Target Terpenuhi (≥ 8 jam)</span>
            <strong className="metric-value">
              {stats.metCount} / {stats.totalDays} hari
            </strong>
            <span className="muted-xs">Kepatuhan harian: {stats.compliancePct}%</span>
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-icon violet">
            <Clock size={18} />
          </div>
          <div>
            <span className="metric-label">Rata-rata Durasi Harian</span>
            <strong className="metric-value">{formatDurationMinutes(stats.avgMinutes)}</strong>
            <span className="muted-xs">{stats.avgMinutes} menit / hari</span>
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-icon amber">
            <TrendingUp size={18} />
          </div>
          <div>
            <span className="metric-label">Durasi Harian Tertinggi</span>
            <strong className="metric-value">{formatDurationMinutes(stats.maxMinutes)}</strong>
            <span className="muted-xs">{stats.maxMinutes} menit</span>
          </div>
        </div>
      </div>

      <PmkDurationChart records={records} />

      <div className="pmk-toolbar">
        <div className="segmented-control">
          <button
            type="button"
            className={`segmented-btn ${filter === 'ALL' ? 'active' : ''}`}
            onClick={() => setFilter('ALL')}
          >
            Semua ({stats.totalDays})
          </button>
          <button
            type="button"
            className={`segmented-btn ${filter === 'MET' ? 'active' : ''}`}
            onClick={() => setFilter('MET')}
          >
            Terpenuhi ({stats.metCount})
          </button>
          <button
            type="button"
            className={`segmented-btn ${filter === 'UNMET' ? 'active' : ''}`}
            onClick={() => setFilter('UNMET')}
          >
            Belum Terpenuhi ({stats.unmetCount})
          </button>
        </div>

        <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportCsv}>
          <Download size={14} />
          <span>Export CSV</span>
        </button>
      </div>

      {filteredRecords.length === 0 ? (
        <div className="screening-empty-filter">
          Tidak ada catatan PMK harian yang sesuai dengan filter status target.
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Total Durasi PMK</th>
                <th>Progres Target (8 Jam)</th>
                <th>Indikator Target</th>
                <th>Terakhir Sinkron</th>
                <th className="text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filteredRecords.map((rec) => {
                const mins = getMinutes(rec);
                const isMet = mins >= PMK_TARGET_MINUTES;
                const pct = Math.min(100, Math.round((mins / PMK_TARGET_MINUTES) * 100));
                const remaining = PMK_TARGET_MINUTES - mins;
                const surplus = mins - PMK_TARGET_MINUTES;

                return (
                  <tr key={rec.id}>
                    <td>
                      <div className="cell-primary">{getRecordDateLabel(rec)}</div>
                    </td>
                    <td>
                      <div className="cell-primary">{formatDurationMinutes(mins)}</div>
                      <div className="cell-sub">{mins} menit</div>
                    </td>
                    <td className="pmk-progress-cell">
                      <div className="pmk-mini-progress-head">
                        <span>{pct}% dari 8 jam</span>
                        <span className="muted-xs">
                          {isMet
                            ? surplus > 0
                              ? `+${formatDurationMinutes(surplus)}`
                              : 'Tepat 8 jam'
                            : `Kurang ${formatDurationMinutes(remaining)}`}
                        </span>
                      </div>
                      <div className="progress-track">
                        <div
                          className={`progress-fill ${isMet ? 'is-met' : 'is-unmet'}`}
                          style={{ width: `${Math.max(pct, mins > 0 ? 2 : 0)}%` }}
                        />
                      </div>
                    </td>
                    <td>
                      <span className={`screening-status ${isMet ? 'is-done' : 'is-pending'}`}>
                        {isMet ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
                        <span>{isMet ? 'Target Terpenuhi' : 'Target Belum Terpenuhi'}</span>
                      </span>
                    </td>
                    <td className="muted-xs">{formatDateTime(rec.updatedAtServer)}</td>
                    <td className="text-right">
                      <button
                        type="button"
                        className="btn-icon-danger"
                        onClick={() => onDeleteDoc(rec.id)}
                        disabled={deletingId === rec.id}
                        title="Hapus catatan harian PMK"
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
