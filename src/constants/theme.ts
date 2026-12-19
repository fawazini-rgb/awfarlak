import '@/global.css';

export const Colors = {
  light: {
    text: '#0b0d0c',
    textSecondary: '#5b625f',
    background: '#ffffff',
    card: '#f6f7f6',
    line: '#e3e6e4',
    accent: '#b8f5d0',
    onAccent: '#0b0d0c',
    warn: '#b3261e',
    ok: '#137a47',
    star: '#9a6b00',
  },
  dark: {
    text: '#f2f4f3',
    textSecondary: '#a3aba7',
    background: '#0b0d0c',
    card: '#141716',
    line: '#262a28',
    accent: '#b8f5d0',
    onAccent: '#0b0d0c',
    warn: '#ff8a80',
    ok: '#7be3ad',
    star: '#ffd36b',
  },
} as const;

export type Palette = (typeof Colors)['light' | 'dark'];

export const Spacing = { one: 4, two: 8, three: 16, four: 24, five: 32 } as const;
export const MaxContentWidth = 900;
