export type ThemeMode = 'light' | 'dark' | 'system';

export type ColorThemeId =
  | 'civic-ledger'
  | 'slate-breeze'
  | 'sage-linen'
  | 'soft-stone';

export interface ColorThemeDefinition {
  id: ColorThemeId;
  name: string;
  description: string;
  recommended?: boolean;
  colors: {
    primary: string;
    light: string;
    accent: string;
  };
  tonalAccent: {
    light: string;
    dark: string;
  };
}

export const COLOR_THEMES: ColorThemeDefinition[] = [
  {
    id: 'civic-ledger',
    name: 'Civic Ledger (Default)',
    description: 'High-contrast institutional navy, warm alabaster paper, and clear sapphire blue.',
    recommended: true,
    colors: {
      primary: '#0F2744',
      light: '#F5F7FA',
      accent: '#1D4ED8',
    },
    tonalAccent: {
      light: '#1B3B66',
      dark: '#60A5FA',
    },
  },
  {
    id: 'slate-breeze',
    name: 'Slate Breeze',
    description: 'Calm harbor slate, morning mist white, and warm honey ochre.',
    colors: {
      primary: '#334E68',
      light: '#F4F7F9',
      accent: '#D99B43',
    },
    tonalAccent: {
      light: '#486888',
      dark: '#87A8C9',
    },
  },
  {
    id: 'sage-linen',
    name: 'Sage Linen',
    description: 'Soft botanical sage, warm linen paper, and gentle clay terracotta.',
    colors: {
      primary: '#3F5E52',
      light: '#F6F4EE',
      accent: '#C97A63',
    },
    tonalAccent: {
      light: '#4D7364',
      dark: '#88B3A1',
    },
  },
  {
    id: 'soft-stone',
    name: 'Soft Stone',
    description: 'Gentle monochromatic warm stone, soft paper white, and muted pebble.',
    colors: {
      primary: '#4A4742',
      light: '#F5F4F0',
      accent: '#736E66',
    },
    tonalAccent: {
      light: '#5C5851',
      dark: '#9D978E',
    },
  },
];

export type TextScaleMode = 'xs' | 'small' | 'standard' | 'large' | 'xlarge';

export interface ThemeConfig {
  mode: ThemeMode;
  themeId: ColorThemeId;
  useContrastAccent: boolean;
  textScale?: TextScaleMode;
}
