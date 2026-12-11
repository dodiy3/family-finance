import React, { useEffect, useState } from 'react';
import { Camera, X, Image as ImageIcon } from 'lucide-react';

interface ReceiptFieldProps {
  file: File | null;
  onChange: (file: File | null) => void;
}

export const ReceiptField: React.FC<ReceiptFieldProps> = ({ file, onChange }) => {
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

      {!previewUrl ? (
        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-600 transition hover:border-emerald-500 hover:bg-emerald-50/40">
          <Camera className="h-4 w-4 text-emerald-600" />
          <span>Ambil Foto / Pilih Nota</span>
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
