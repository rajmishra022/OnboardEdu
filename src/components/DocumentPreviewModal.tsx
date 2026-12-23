import { useEffect, useState } from 'react';
import { Download, FileText, Loader2, X } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import { formatBytes } from '../lib/domain.ts';
import type { DocumentItem } from '../types/app.ts';

interface DocumentPreviewModalProps {
  document: DocumentItem | null;
  onClose: () => void;
}

export function DocumentPreviewModal({ document: docItem, onClose }: DocumentPreviewModalProps) {
  const [blobUrl, setBlobUrl] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!docItem || !docItem.fileName) return;
    let objectUrl = '';
    let active = true;
    setLoading(true);
    setError('');
    setBlobUrl('');

    authFetch(`/api/documents/${docItem.id}/file`)
      .then(async (res) => {
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || 'Could not load document preview.');
        }
        return res.blob();
      })
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setBlobUrl(objectUrl);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to preview document.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [docItem]);

  if (!docItem) return null;

  const isPdf = docItem.mimeType === 'application/pdf';
  const isImage = docItem.mimeType.startsWith('image/');

  const handleDownload = async () => {
    try {
      const res = await authFetch(`/api/documents/${docItem.id}/file?download=1`);
      if (!res.ok) throw new Error('Download failed.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = window.document.createElement('a');
      a.href = url;
      a.download = docItem.fileName || 'document';
      window.document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setError('Unable to download file right now.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#062438]/70 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Preview ${docItem.label}`}
    >
      <div className="bg-[#F8FCFF] border border-[#CFE0EE] rounded-sm w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[#DCE9F5] bg-white">
          <div className="min-w-0">
            <h3 className="font-display text-xl font-semibold text-[#0F172A] truncate">{docItem.label}</h3>
            <p className="text-xs text-[#52647A] truncate mt-0.5">
              {docItem.fileName} · {formatBytes(docItem.fileSize)} · Private Record
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0369A1] border border-[#BDD4E7] rounded-sm hover:bg-[#E0F2FE] transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-[#52647A] hover:text-[#0F172A] rounded-sm hover:bg-[#E0F2FE] transition-colors cursor-pointer"
              aria-label="Close preview"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-[#E0F2FE] p-6 flex items-center justify-center min-h-[380px]">
          {loading ? (
            <div className="flex flex-col items-center gap-2 text-[#52647A] text-sm">
              <Loader2 className="w-6 h-6 animate-spin text-[#0369A1]" />
              <span>Loading encrypted record...</span>
            </div>
          ) : error ? (
            <div className="text-center max-w-sm">
              <FileText className="w-8 h-8 text-[#7B8FA3] mx-auto mb-2" />
              <p className="text-sm text-[#8B1A16] font-medium">{error}</p>
            </div>
          ) : blobUrl && isImage ? (
            <img
              src={blobUrl}
              alt={docItem.label}
              referrerPolicy="no-referrer"
              className="max-w-full max-h-[65vh] object-contain border border-[#CFE0EE] bg-white"
            />
          ) : blobUrl && isPdf ? (
            <iframe
              src={blobUrl}
              title={docItem.label}
              className="w-full h-[65vh] border border-[#CFE0EE] bg-white"
            />
          ) : (
            <p className="text-sm text-[#475569]">Preview unavailable for this file type. Use Download to view.</p>
          )}
        </div>
      </div>
    </div>
  );
}
