import React, { useEffect, useState } from 'react';
import { Camera, X, Image as ImageIcon } from 'lucide-react';

interface ReceiptFieldProps {
  file: File | null;
  onChange: (file: File | null) => void;
  existingReceiptPath?: string | null;
  onRemoveExisting?: () => void;
}

export const ReceiptField: React.FC<ReceiptFieldProps> = ({
  file,
  onChange,
  existingReceiptPath,
  onRemoveExisting,
}) => {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0] || null;
    if (selected && !selected.type.startsWith('image/')) {
      alert('Harap pilih file gambar (JPG, PNG, atau WebP).');
      return;
    }
    onChange(selected);
  };

  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-slate-700">
        Foto Bukti Nota <span className="text-xs font-normal text-slate-400">(Opsional)</span>
      </label>

      {!previewUrl && existingReceiptPath && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-800">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <ImageIcon className="h-4 w-4 text-emerald-600" />
            Nota tersimpan terlampir
          </span>
          {onRemoveExisting && (
            <button
              type="button"
              onClick={onRemoveExisting}
              className="rounded-lg px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-100"
            >
              Hapus Nota
            </button>
          )}
        </div>
      )}

      {!previewUrl ? (
        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-600 transition hover:border-emerald-500 hover:bg-emerald-50/40">
          <Camera className="h-4 w-4 text-emerald-600" />
          <span>{existingReceiptPath ? 'Ganti Foto Nota' : 'Ambil Foto / Pilih Nota'}</span>
          <input
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileChange}
            className="hidden"
          />
        </label>
      ) : (
        <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
          <img
            src={previewUrl}
            alt="Pratinjau Nota"
            className="max-h-48 w-full object-contain"
          />
          <button
            type="button"
            onClick={() => onChange(null)}
            className="absolute right-2 top-2 rounded-full bg-slate-900/75 p-1.5 text-white transition hover:bg-rose-600"
            title="Hapus foto nota"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="flex items-center gap-1.5 bg-white/90 px-3 py-1.5 text-xs text-slate-600">
            <ImageIcon className="h-3.5 w-3.5 text-emerald-600" />
            <span className="truncate">{file?.name}</span>
          </div>
        </div>
      )}
    </div>
  );
};
