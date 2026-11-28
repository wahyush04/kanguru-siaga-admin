import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Baby,
  ChevronRight,
  Clock,
  Download,
  LogOut,
  Search,
  ShieldCheck,
  Smartphone,
  Trash2,
  Users,
} from 'lucide-react';
import { BabyDetailPanel } from '../components/BabyDetailPanel';
import { useAuth } from '../contexts/auth-context';
import { deleteBabyRecordCascade, subscribeBabyRecords } from '../services/firestoreService';
import type { BabyRecord } from '../types/kanguru';
import { downloadCsv, formatDateTime } from '../utils/formatters';

export function DashboardPage() {
  const { user, logout } = useAuth();
  const [records, setRecords] = useState<BabyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [envFilter, setEnvFilter] = useState('ALL');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    const unsub = subscribeBabyRecords(
      (data) => {
        setRecords(data);
        setLoading(false);
        setError(null);
      },
      (err) => {
        setError(`Gagal membaca data Firestore: ${err.message}`);
        setLoading(false);
      },
    );
    return () => unsub();
  }, []);

  const environments = useMemo(() => {
    const set = new Set<string>();
    for (const r of records) {
      if (r.environment) set.add(r.environment);
    }
    return Array.from(set).sort();
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((rec) => {
      if (envFilter !== 'ALL' && rec.environment !== envFilter) return false;
      if (!q) return true;
      return (
        (rec.babyName ?? '').toLowerCase().includes(q) ||
        (rec.motherName ?? '').toLowerCase().includes(q) ||
        (rec.motherPhoneNumber ?? '').toLowerCase().includes(q) ||
        rec.id.toLowerCase().includes(q)
      );
    });
  }, [records, searchQuery, envFilter]);

  const selectedRecord = useMemo(
    () => records.find((r) => r.id === selectedId) ?? null,
    [records, selectedId],
  );

  const productionCount = useMemo(
    () => records.filter((r) => r.environment === 'PRODUCTION').length,
    [records],
  );

  const latestSync = records[0]?.updatedAtServer;

  async function handleDeleteRecord(record: BabyRecord) {
    const confirmed = window.confirm(
      `Hapus seluruh rekam medis "${record.babyName ?? record.id}" (termasuk profil, pertumbuhan, PMK, dan skrining)? Tindakan ini tidak dapat dibatalkan.`,
    );
    if (!confirmed) return;

    setDeletingId(record.id);
    setError(null);
    try {
      await deleteBabyRecordCascade(record.id);
      if (selectedId === record.id) {
        setSelectedId(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus rekam medis.');
    } finally {
      setDeletingId(null);
    }
  }

  function handleExportCsv() {
    const headers = [
      'User Document ID',
      'Nama Bayi',
      'Nama Ibu',
      'No. HP Ibu',
      'Environment',
      'Versi App',
      'Terakhir Sinkron',
    ];
    const rows = filteredRecords.map((r) => [
      r.id,
      r.babyName ?? '',
      r.motherName ?? '',
      r.motherPhoneNumber ?? '',
      r.environment ?? '',
      r.appVersion ?? '',
      formatDateTime(r.updatedAtServer),
    ]);
    downloadCsv('kanguru_siaga_baby_records.csv', headers, rows);
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="topbar-brand" onClick={() => setSelectedId(null)} role="button" tabIndex={0}>
            <div className="brand-mark small">
              <Baby size={20} />
            </div>
            <div>
              <h1 className="topbar-title">Kanguru Siaga Admin</h1>
              <div className="live-indicator">
                <span className="live-dot" />
                <span>Real-time Firestore • kanguru-siaga</span>
              </div>
            </div>
          </div>

          <div className="topbar-right">
            <div className="admin-chip">
              <ShieldCheck size={15} />
              <span>{user?.email ?? 'Admin'}</span>
            </div>
            <button type="button" className="btn btn-ghost" onClick={logout}>
              <LogOut size={15} />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <main className="main-content">
        {error && (
          <div className="alert-error" style={{ marginBottom: '1.25rem' }} role="alert">
            <span>{error}</span>
          </div>
        )}

        {selectedRecord ? (
          <BabyDetailPanel
            key={selectedRecord.id}
            record={selectedRecord}
            onBack={() => setSelectedId(null)}
            onRequestDeleteRecord={handleDeleteRecord}
          />
        ) : (
          <>
            <section className="kpi-grid" aria-label="Ringkasan data">
              <div className="kpi-card">
                <div className="metric-icon teal">
                  <Users size={20} />
                </div>
                <div>
                  <span className="metric-label">Total Rekam Bayi</span>
                  <strong className="kpi-value">{records.length}</strong>
                  <span className="muted-xs">Koleksi baby_records</span>
                </div>
              </div>

              <div className="kpi-card">
                <div className="metric-icon blue">
                  <Smartphone size={20} />
                </div>
                <div>
                  <span className="metric-label">Data Production</span>
                  <strong className="kpi-value">{productionCount}</strong>
                  <span className="muted-xs">Dari aplikasi Android aktif</span>
                </div>
              </div>

              <div className="kpi-card">
                <div className="metric-icon violet">
                  <Clock size={20} />
                </div>
                <div>
                  <span className="metric-label">Sinkronisasi Terakhir</span>
                  <strong className="kpi-value-sm">{formatDateTime(latestSync)}</strong>
                  <span className="muted-xs">Pembaruan real-time</span>
                </div>
              </div>

              <div className="kpi-card">
                <div className="metric-icon amber">
                  <Activity size={20} />
                </div>
                <div>
                  <span className="metric-label">Status Akses</span>
                  <strong className="kpi-value-sm status-ok">Admin Verified</strong>
                  <span className="muted-xs">Custom claim admin: true</span>
                </div>
              </div>
            </section>

            <section className="card-surface">
              <div className="toolbar">
                <div>
                  <h2 className="panel-title">Daftar Rekam Medis Bayi</h2>
                  <p className="muted-sm">
                    Klik baris pasien untuk melihat profil bayi, grafik pertumbuhan, rekam harian
                    PMK, dan skrining.
                  </p>
                </div>

                <div className="toolbar-controls">
                  <div className="input-wrapper search-box">
                    <Search size={15} className="input-icon" />
                    <input
                      type="search"
                      className="text-input with-icon"
                      placeholder="Cari nama bayi, ibu, no. HP, ID..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>

                  {environments.length > 0 && (
                    <select
                      className="text-input env-select"
                      value={envFilter}
                      onChange={(e) => setEnvFilter(e.target.value)}
                      aria-label="Filter environment"
                    >
                      <option value="ALL">Semua Environment</option>
                      {environments.map((env) => (
                        <option key={env} value={env}>
                          {env}
                        </option>
                      ))}
                    </select>
                  )}

                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={handleExportCsv}
                    disabled={filteredRecords.length === 0}
                  >
                    <Download size={15} />
                    <span>Export CSV</span>
                  </button>
                </div>
              </div>

              {loading ? (
                <div className="empty-box">Menghubungkan ke Cloud Firestore...</div>
              ) : filteredRecords.length === 0 ? (
                <div className="empty-box">
                  <Baby size={28} className="empty-icon" />
                  <p className="empty-title">
                    {records.length === 0
                      ? 'Belum ada data tersinkronisasi'
                      : 'Tidak ada data yang cocok dengan pencarian'}
                  </p>
                  <p className="muted-sm">
                    {records.length === 0
                      ? 'Data dari aplikasi Android Kanguru Siaga akan otomatis muncul di sini.'
                      : 'Coba ubah kata kunci pencarian atau filter environment.'}
                  </p>
                </div>
              ) : (
                <div className="table-wrap">
                  <table className="data-table interactive">
                    <thead>
                      <tr>
                        <th>Bayi</th>
                        <th>Ibu & Kontak</th>
                        <th>Environment</th>
                        <th>Versi App</th>
                        <th>Terakhir Sinkron</th>
                        <th className="text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredRecords.map((rec) => (
                        <tr
                          key={rec.id}
                          onClick={() => setSelectedId(rec.id)}
                          className="clickable-row"
                        >
                          <td>
                            <div className="cell-primary">{rec.babyName ?? 'Tanpa Nama'}</div>
                            <div className="cell-sub mono-inline">{rec.id}</div>
                          </td>
                          <td>
                            <div className="cell-primary">{rec.motherName ?? '—'}</div>
                            <div className="cell-sub">{rec.motherPhoneNumber ?? '—'}</div>
                          </td>
                          <td>
                            <span className="pill pill-teal">{rec.environment ?? '—'}</span>
                          </td>
                          <td>v{rec.appVersion ?? '—'}</td>
                          <td className="muted-xs">{formatDateTime(rec.updatedAtServer)}</td>
                          <td className="text-right">
                            <div
                              className="row-actions"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                className="btn btn-sm btn-secondary"
                                onClick={() => setSelectedId(rec.id)}
                              >
                                <span>Detail</span>
                                <ChevronRight size={14} />
                              </button>
                              <button
                                type="button"
                                className="btn-icon-danger"
                                onClick={() => handleDeleteRecord(rec)}
                                disabled={deletingId === rec.id}
                                title="Hapus rekam medis"
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
