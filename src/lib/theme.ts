export type ThemeId = 'emerald' | 'ocean' | 'sunset' | 'lavender' | 'dark';

export interface ThemeOption {
  id: ThemeId;
  name: string;
  description: string;
  primaryHex: string;
  secondaryHex: string;
  bgHex: string;
  isDark?: boolean;
}

export const THEMES: ThemeOption[] = [
  {
    id: 'emerald',
    name: 'Emerald Mint',
    description: 'Hijau zamrud segar & bersih',
    primaryHex: '#059669',
    secondaryHex: '#0f766e',
    bgHex: '#f8fafc',
  },
  {
    id: 'ocean',
    name: 'Royal Ocean',
    description: 'Biru laut modern & menenangkan',
    primaryHex: '#0284c7',
    secondaryHex: '#1d4ed8',
    bgHex: '#f4f8fc',
  },
  {
    id: 'sunset',
    name: 'Warm Sunset',
    description: 'Oranye senja hangat & ramah keluarga',
    primaryHex: '#ea580c',
    secondaryHex: '#d97706',
    bgHex: '#fdf8f5',
  },
  {
    id: 'lavender',
    name: 'Lavender Berry',
    description: 'Ungu lembut & estetik',
    primaryHex: '#7c3aed',
    secondaryHex: '#4f46e5',
    bgHex: '#f8f7fc',
  },
  {
    id: 'dark',
    name: 'Midnight Dark',
    description: 'Mode gelap nyaman di mata malam hari',
    primaryHex: '#10b981',
    secondaryHex: '#0f172a',
    bgHex: '#0b1120',
    isDark: true,
  },
];

const STORAGE_KEY = 'kaskeluarga-theme';

export function getSavedTheme(): ThemeId {
  try {
    const saved = localStorage.getItem(STORAGE_KEY) as ThemeId | null;
    if (saved && THEMES.some((t) => t.id === saved)) {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return 'emerald';
}

export function applyTheme(themeId: ThemeId): void {
  const theme = THEMES.find((t) => t.id === themeId) || THEMES[0];
  document.documentElement.setAttribute('data-theme', theme.id);

  try {
    localStorage.setItem(STORAGE_KEY, theme.id);
  } catch {
    // ignore storage errors
  }

  const metaThemeColor = document.querySelector('meta[name="theme-color"]');
  if (metaThemeColor) {
    metaThemeColor.setAttribute('content', theme.isDark ? '#151f32' : theme.primaryHex);
  }
}

export function initTheme(): ThemeId {
  const current = getSavedTheme();
  applyTheme(current);
  return current;
}
