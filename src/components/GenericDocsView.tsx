import { Trash2, FileText } from 'lucide-react';
import type { GenericFirestoreDoc } from '../types/kanguru';
import { formatDateTime, formatFieldLabel, formatUnknownValue } from '../utils/formatters';

interface GenericDocsViewProps {
  title: string;
  emptyDescription: string;
  docs: GenericFirestoreDoc[];
  loading: boolean;
  onDelete: (docId: string) => Promise<void>;
  deletingId: string | null;
}

export function GenericDocsView({
  title,
  emptyDescription,
  docs,
  loading,
  onDelete,
  deletingId,
}: GenericDocsViewProps) {
  if (loading) {
    return <div className="empty-box">Memuat data {title.toLowerCase()}...</div>;
  }

  if (docs.length === 0) {
    return (
      <div className="empty-box">
        <FileText size={28} className="empty-icon" />
        <p className="empty-title">Belum ada data {title}</p>
        <p className="muted-sm">{emptyDescription}</p>
      </div>
    );
  }

  return (
    <div className="generic-docs-grid">
      {docs.map((item) => {
        const entries = Object.entries(item).filter(([key]) => key !== 'id');
        return (
          <article key={item.id} className="subdoc-card">
            <div className="subdoc-header">
              <div>
                <span className="mono-badge">{item.id}</span>
                {item.updatedAtServer && (
                  <span className="muted-xs" style={{ marginLeft: '0.5rem' }}>
                    Update: {formatDateTime(item.updatedAtServer)}
                  </span>
                )}
              </div>
              <button
                type="button"
                className="btn-icon-danger"
                onClick={() => onDelete(item.id)}
                disabled={deletingId === item.id}
                title="Hapus dokumen"
              >
                <Trash2 size={15} />
              </button>
            </div>

            <dl className="kv-list">
              {entries.map(([key, value]) => (
                <div key={key} className="kv-row">
                  <dt className="kv-key">{formatFieldLabel(key)}</dt>
                  <dd className="kv-val">{formatUnknownValue(value)}</dd>
                </div>
              ))}
            </dl>
          </article>
        );
      })}
    </div>
  );
}
