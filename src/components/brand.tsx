import { Image } from 'expo-image';

import { LOGO_COLOR, LOGO_ON_NAVY } from './brand-svg';

/** The «أوفر لكم» logo. 927×296 artwork; `onNavy` for the dark header. */
export function BrandLogo({ height = 34, onNavy = true }: { height?: number; onNavy?: boolean }) {
  return <Image source={{ uri: onNavy ? LOGO_ON_NAVY : LOGO_COLOR }} style={{ height, width: (height * 927) / 296 }} contentFit="contain" accessibilityLabel="أوفر لكم" />;
}
