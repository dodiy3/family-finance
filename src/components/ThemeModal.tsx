import React from 'react';
import { X, Check } from 'lucide-react';
import { APP_THEMES, ThemeId } from '../lib/theme';

interface ThemeModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentTheme: ThemeId;
  onSelectTheme: (id: ThemeId) => void;
}

export const ThemeModal: React.FC<ThemeModalProps> = ({
  isOpen,
  onClose,
  currentTheme,
  onSelectTheme,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-800">Pilih Tema Tampilan</h3>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-2">
          {Object.values(APP_THEMES).map((theme) => {
            const active = theme.id === currentTheme;
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => {
                  onSelectTheme(theme.id);
                  onClose();
                }}
                className={`flex w-full items-center justify-between rounded-xl border p-3 text-left transition ${
                  active ? 'border-slate-800 bg-slate-50' : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className={`h-5 w-5 rounded-full ${theme.primaryBg}`} />
                  <span className="text-sm font-medium text-slate-800">{theme.name}</span>
                </div>
                {active && <Check className="h-4 w-4 text-slate-800" />}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
