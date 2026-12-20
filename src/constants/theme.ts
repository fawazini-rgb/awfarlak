import '@/global.css';

export const Colors = {
  light: {
    text: '#1a1a1a',
    textSecondary: '#6b6b6b',
    background: '#ffffff',
    card: '#f6f4f1', // page ground
    line: '#ece8e3',
    accent: '#e8352b', // brand red: deals, buttons, selection
    onAccent: '#ffffff',
    warn: '#e8352b',
    ok: '#e8352b',
    star: '#9a6b00',
    sun: '#ffc531', // yellow highlight for prices and banners
    deep: '#9f1d16', // dark red for banners
    soft: '#fff0ec', // pale red panels
  },
  dark: {
    text: '#f4f2ef',
    textSecondary: '#a9a49e',
    background: '#1b1a19',
    card: '#121110',
    line: '#2c2a28',
    accent: '#ff5a4e',
    onAccent: '#ffffff',
    warn: '#ff7a70',
    ok: '#ff7a70',
    star: '#ffd36b',
    sun: '#ffc531',
    deep: '#7a1611',
    soft: '#2a1715',
  },
} as const;

export type Palette = (typeof Colors)['light' | 'dark'];

export const Spacing = { one: 4, two: 8, three: 16, four: 24, five: 32 } as const;
export const MaxContentWidth = 900;
