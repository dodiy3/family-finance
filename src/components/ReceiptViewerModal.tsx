import React, { useEffect, useState } from 'react';
import { X, Loader2 } from 'lucide-react';
import { getReceiptSignedUrl } from '../utils/receiptStorage';

interface ReceiptViewerModalProps {
  receiptPath: string | null;
  onClose: () => void;
}

export const ReceiptViewerModal: React.FC<ReceiptViewerModalProps> = ({ receiptPath, onClose }) => {
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!receiptPath) return;
    setLoading(true);
    getReceiptSignedUrl(receiptPath).then((url) => {
      setSignedUrl(url);
      setLoading(false);
    });
  }, [receiptPath]);

  if (!receiptPath) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative max-h-[90vh] w-full max-w-lg overflow-hidden rounded-2xl bg-white p-4 shadow-2xl"
      >
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-800">Bukti Nota Transaksi</h3>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex min-h-[240px] items-center justify-center rounded-xl bg-slate-100">
          {loading ? (
            <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
          ) : signedUrl ? (
            <img src={signedUrl} alt="Bukti Nota" className="max-h-[72vh] w-auto rounded-lg object-contain" />
          ) : (
            <p className="text-sm text-rose-500">Gagal memuat foto nota.</p>
          )}
        </div>
      </div>
    </div>
  );
};
