import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Download,
  ExternalLink,
  FileDown,
  FileSpreadsheet,
  Loader2,
  Maximize2,
  RefreshCw,
  X,
} from 'lucide-react';
import {
  buildFentonCsv,
  fetchFentonZScores,
  generateFentonChart,
  resolveFentonSex,
  type FentonChartResult,
} from '../services/fentonService';
import type { BabyProfile, BabyRecord, GrowthMeasurement } from '../types/kanguru';

interface FentonGrowthChartProps {
  record: BabyRecord;
  profile: BabyProfile | null;
  measurements: GrowthMeasurement[];
}

function triggerFileDownload(content: Blob | string, filename: string, mimeType?: string): void {
  const blob =
    content instanceof Blob ? content : new Blob([content], { type: mimeType ?? 'text/plain' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function FentonGrowthChart({ record, profile, measurements }: FentonGrowthChartProps) {
  const [chart, setChart] = useState<FentonChartResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [downloadingCsv, setDownloadingCsv] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);

  const sex = resolveFentonSex(profile?.gender);
  const payload = useMemo(
    () => buildFentonCsv(record, profile, measurements),
    [record, profile, measurements],
  );

  useEffect(() => {
    if (payload.validCount === 0) {
      return;
    }

    const controller = new AbortController();
    let active = true;

    async function loadChart() {
      setLoading(true);
      setError(null);
      try {
        const chartRes = await generateFentonChart(payload.csvText, 'jpg', controller.signal);
        if (!active) return;
        setChart(chartRes);
      } catch (err) {
        if (!active) return;
        if (err instanceof Error && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Gagal memuat gambar grafik Fenton.');
        setChart(null);
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadChart();

    return () => {
      active = false;
      controller.abort();
    };
  }, [payload.csvText, payload.validCount, reloadNonce]);

  async function handleDownloadPdf() {
    if (payload.validCount === 0) return;
    setDownloadingPdf(true);
    setError(null);
    try {
      const pdfRes = await generateFentonChart(payload.csvText, 'pdf');
      const link = document.createElement('a');
      link.href = pdfRes.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.download = pdfRes.filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat file PDF grafik Fenton.');
    } finally {
      setDownloadingPdf(false);
    }
  }

  async function handleDownloadZScoreCsv() {
    if (payload.validCount === 0) return;
    setDownloadingCsv(true);
    setError(null);
    try {
      const zRes = await fetchFentonZScores(payload.csvText);
      const safeName = (profile?.babyName ?? record.babyName ?? record.id).replace(
        /[^a-zA-Z0-9_-]/g,
        '_',
      );
      triggerFileDownload(zRes.csvText, `fenton_zscore_${safeName}.csv`, 'text/csv;charset=utf-8;');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengunduh Z-Score CSV dari Fenton.');
    } finally {
      setDownloadingCsv(false);
    }
  }

  if (payload.validCount === 0) {
    return (
      <div className="chart-card">
        <div className="chart-header">
          <div>
            <h4 className="section-subtitle">Grafik Pertumbuhan Fenton (2025)</h4>
            <p className="muted-sm">
              Memerlukan minimal 1 pengukuran dengan usia PMA antara 22–50 minggu untuk membuat
              grafik Fenton.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fenton-wrapper">
      <div className="chart-card fenton-card">
        <div className="chart-header">
          <div>
            <div className="fenton-title-row">
              <h4 className="section-subtitle">Grafik Pertumbuhan Fenton (Third-Generation 2025)</h4>
              <span className={`pill ${sex === 'F' ? 'pill-pink' : 'pill-blue'}`}>
                {sex === 'F' ? 'Perempuan (Girls)' : 'Laki-laki (Boys)'}
              </span>
            </div>
            <p className="muted-sm">
              {payload.validCount} titik pengukuran terplot via <code>FentonGrowth.ca</code>
              {payload.skippedCount > 0 &&
                ` (${payload.skippedCount} titik di luar rentang 22–50 minggu PMA dilewati)`}
            </p>
          </div>

          <div className="fenton-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setReloadNonce((n) => n + 1)}
              disabled={loading}
              title="Muat ulang grafik Fenton"
            >
              <RefreshCw size={14} className={loading ? 'spin' : ''} />
              <span>Muat Ulang</span>
            </button>

            {chart && (
              <>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setZoomOpen(true)}
                >
                  <Maximize2 size={14} />
                  <span>Perbesar</span>
                </button>
                <a
                  href={chart.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  download={chart.filename}
                  className="btn btn-secondary btn-sm btn-link"
                >
                  <Download size={14} />
                  <span>JPG</span>
                </a>
              </>
            )}

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleDownloadPdf}
              disabled={downloadingPdf || loading}
            >
              {downloadingPdf ? (
                <Loader2 size={14} className="spin" />
              ) : (
                <FileDown size={14} />
              )}
              <span>PDF</span>
            </button>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleDownloadZScoreCsv}
              disabled={downloadingCsv || loading}
            >
              {downloadingCsv ? (
                <Loader2 size={14} className="spin" />
              ) : (
                <FileSpreadsheet size={14} />
              )}
              <span>Z-Score CSV</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="alert-error" role="alert">
            <span className="fenton-error-inline">
              <AlertCircle size={16} /> {error}
            </span>
            <button
              type="button"
              className="btn btn-sm btn-secondary"
              onClick={() => setReloadNonce((n) => n + 1)}
            >
              Coba Lagi
            </button>
          </div>
        )}

        <div className="fenton-image-stage">
          {loading ? (
            <div className="fenton-loading-box">
              <Loader2 size={28} className="spin" />
              <p>Menghasilkan grafik pertumbuhan Fenton...</p>
            </div>
          ) : chart ? (
            <button
              type="button"
              className="fenton-image-btn"
              onClick={() => setZoomOpen(true)}
              title="Klik untuk memperbesar grafik Fenton"
            >
              <img
                src={chart.url}
                alt={`Grafik Pertumbuhan Fenton - ${profile?.babyName ?? record.babyName ?? 'Pasien'}`}
                className="fenton-chart-img"
              />
            </button>
          ) : null}
        </div>
      </div>

      {zoomOpen && chart && (
        <div
          className="lightbox-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Pratinjau Grafik Fenton"
          onClick={() => setZoomOpen(false)}
        >
          <div className="lightbox-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="lightbox-header">
              <div>
                <strong>Grafik Pertumbuhan Fenton</strong>
                <span className="muted-xs" style={{ marginLeft: '0.6rem' }}>
                  {chart.filename}
                </span>
              </div>
              <div className="header-btn-group">
                <a
                  href={chart.url}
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
                  onClick={() => setZoomOpen(false)}
                  aria-label="Tutup pratinjau"
                >
                  <X size={16} />
                </button>
              </div>
            </div>
            <div className="lightbox-body">
              <img src={chart.url} alt={chart.filename} className="lightbox-img" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
