export type ThemeId = 'emerald' | 'ocean' | 'sunset' | 'violet' | 'slate';

export interface AppTheme {
  id: ThemeId;
  name: string;
  primaryBg: string;
  primaryHover: string;
  primaryText: string;
  softBg: string;
  ring: string;
  gradient: string;
}

export const APP_THEMES: Record<ThemeId, AppTheme> = {
  emerald: {
    id: 'emerald',
    name: 'Zamrud Keluarga',
    primaryBg: 'bg-emerald-600',
    primaryHover: 'hover:bg-emerald-700',
    primaryText: 'text-emerald-600',
    softBg: 'bg-emerald-50',
    ring: 'focus:ring-emerald-500',
    gradient: 'from-emerald-600 to-teal-700',
  },
  ocean: {
    id: 'ocean',
    name: 'Samudra Tenang',
    primaryBg: 'bg-sky-600',
    primaryHover: 'hover:bg-sky-700',
    primaryText: 'text-sky-600',
    softBg: 'bg-sky-50',
    ring: 'focus:ring-sky-500',
    gradient: 'from-sky-600 to-blue-700',
  },
  sunset: {
    id: 'sunset',
    name: 'Senja Hangat',
    primaryBg: 'bg-amber-600',
    primaryHover: 'hover:bg-amber-700',
    primaryText: 'text-amber-600',
    softBg: 'bg-amber-50',
    ring: 'focus:ring-amber-500',
    gradient: 'from-amber-500 to-orange-600',
  },
  violet: {
    id: 'violet',
    name: 'Lavender Modern',
    primaryBg: 'bg-violet-600',
    primaryHover: 'hover:bg-violet-700',
    primaryText: 'text-violet-600',
    softBg: 'bg-violet-50',
    ring: 'focus:ring-violet-500',
    gradient: 'from-violet-600 to-indigo-700',
  },
  slate: {
    id: 'slate',
    name: 'Minimalis Monokrom',
    primaryBg: 'bg-slate-800',
    primaryHover: 'hover:bg-slate-900',
    primaryText: 'text-slate-800',
    softBg: 'bg-slate-100',
    ring: 'focus:ring-slate-600',
    gradient: 'from-slate-800 to-slate-950',
  },
};
