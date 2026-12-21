import '@/global.css';

// Design v5 (Fawaz 2026-12-21, project «تصميم الموقع»): navy + light Tiffany; coral only for discounts and price drops.
export const Colors = {
  light: {
    text: '#0B2545', // navy
    textSecondary: '#5B6B7F',
    background: '#FFFFFF', // cards
    card: '#F7FAFB', // page ground
    line: '#E3EAEF',
    accent: '#0B2545', // navy: header, primary buttons
    onAccent: '#FFFFFF',
    sel: '#7DD3C8', // tif: selected chips and tabs (text on it is navy)
    onSel: '#0B2545',
    deal: '#F4615A', // coral: discounts only
    dealInk: '#C93A33',
    deal50: '#FDE8E7',
    link: '#1A7A6F',
    warn: '#C93A33',
    ok: '#1A7A6F',
    star: '#9a6b00',
    sun: '#7DD3C8', // tif highlight (text on it is navy)
    deep: '#16406B', // navy 2
    soft: '#E3F6F3', // tif 50
  },
  dark: {
    text: '#E8F1F5',
    textSecondary: '#9FB0C2',
    background: '#132E4F',
    card: '#0B2545',
    line: '#1F3D60',
    accent: '#7DD3C8',
    onAccent: '#0B2545',
    sel: '#7DD3C8',
    onSel: '#0B2545',
    deal: '#F4615A',
    dealInk: '#FF8A84',
    deal50: '#3A1E2A',
    link: '#7DD3C8',
    warn: '#FF8A84',
    ok: '#7DD3C8',
    star: '#ffd36b',
    sun: '#7DD3C8',
    deep: '#16406B',
    soft: '#16406B',
  },
} as const;

export type Palette = (typeof Colors)['light' | 'dark'];

/** Corners from the design: cards 12, buttons 10, badges 6, store logos 9. */
export const Radius = { card: 12, button: 10, chip: 10, badge: 6, storeLogo: 9, pill: 999 } as const;

export const Spacing = { one: 4, two: 8, three: 16, four: 24, five: 32 } as const;
export const MaxContentWidth = 900;
