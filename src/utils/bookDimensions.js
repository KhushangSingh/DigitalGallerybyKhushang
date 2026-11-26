export const PAGE_WIDTH = 0.92;
export const PAGE_HEIGHT = 1.28;
export const BOOK_ASPECT = PAGE_WIDTH / PAGE_HEIGHT;
export const COVER_SPINE_FRACTION = 0.1;
export const COVER_CORNER_FRACTION = 0.035;

export function coverTextColors(color) {
  const value = Number.parseInt(color?.slice(1), 16);
  const linear = (channel) => {
    const srgb = channel / 255;
    return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  };
  const luminance = 0.2126 * linear((value >> 16) & 255) +
    0.7152 * linear((value >> 8) & 255) + 0.0722 * linear(value & 255);
  return luminance > 0.18
    ? { primary: '#121814', muted: '#314536' }
    : { primary: '#F6F1E8', muted: '#DCD4C7' };
}
