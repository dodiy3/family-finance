import React from 'react';
import { THEMES, ThemeId } from '../lib/theme';
import { Palette, X, Check } from 'lucide-react';

interface ThemeModalProps {
  currentTheme: ThemeId;
  onSelectTheme: (themeId: ThemeId) => void;
  onClose: () => void;
}

export const ThemeModal: React.FC<ThemeModalProps> = ({
  currentTheme,
  onSelectTheme,
  onClose,
}) => {
  return (
    <div
      className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 z-50"
      onClick={onClose}
    >
      <div
        className="th-card rounded-t-3xl sm:rounded-2xl max-w-md w-full overflow-hidden shadow-2xl border"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b th-border th-soft-primary">
          <div className="flex items-center gap-2 font-bold text-sm sm:text-base">
            <Palette className="w-5 h-5" />
            <span>Pilih Tema Tampilan</span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 th-muted th-hover-subtle rounded-lg transition"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-2.5">
          <p className="text-xs sm:text-sm th-muted mb-3">
            Tema tersimpan otomatis di perangkat ini untuk kenyamanan Anda.
          </p>

          {THEMES.map((theme) => {
            const isSelected = currentTheme === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => {
                  onSelectTheme(theme.id);
                }}
                className={`w-full flex items-center justify-between p-3.5 rounded-2xl border text-left transition-all ${
                  isSelected
                    ? 'th-soft-primary shadow-sm ring-1 ring-current'
                    : 'th-card th-hover-subtle'
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center shadow-inner shrink-0 border border-black/10"
                    style={{
                      background: `linear-gradient(135deg, ${theme.primaryHex}, ${theme.secondaryHex})`,
                    }}
                  >
                    <span
                      className="w-4 h-4 rounded-full border-2 border-white shadow-sm"
                      style={{ backgroundColor: theme.bgHex }}
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold text-sm th-text truncate">{theme.name}</p>
                    <p className="text-xs th-muted truncate">{theme.description}</p>
                  </div>
                </div>

                <div
                  className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition ${
                    isSelected ? 'th-btn-primary' : 'border th-border'
                  }`}
                >
                  {isSelected && <Check className="w-3.5 h-3.5 text-white" />}
                </div>
              </button>
            );
          })}
        </div>

        <div className="px-5 sm:px-6 pb-5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 th-btn-primary font-semibold text-sm rounded-xl shadow-sm transition"
          >
            Selesai
          </button>
        </div>
      </div>
    </div>
  );
};
