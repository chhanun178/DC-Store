/**
 * DC Store Theme Color Palette
 *
 * Core 5-color coastal/cyan palette used across both Customer and Vendor sides.
 */
export const palette = {
  deepTwilight: '#03045E',
  brightTealBlue: '#0077B6',
  turquoiseSurf: '#00B4D8',
  frostedBlue: '#90E0EF',
  lightCyan: '#CAF0F8',
} as const

export const themeColors = {
  brand: {
    50: '#F0FAFD',
    100: palette.lightCyan, // #CAF0F8
    200: palette.frostedBlue, // #90E0EF
    300: '#48CAE4',
    400: palette.turquoiseSurf, // #00B4D8
    500: '#0096C7',
    600: palette.brightTealBlue, // #0077B6
    700: '#023E8A',
    800: palette.deepTwilight, // #03045E
    900: '#020344',
    950: '#01022B',
  },
  warm: {
    50: '#F5F5F7',
    100: '#ECEEF2',
    200: '#E2E4E9',
    300: '#CBD0D8',
    400: '#9CA3AF',
    500: '#6B7280',
    600: '#4B5563',
    700: '#374151',
    800: '#1F2937',
    900: palette.deepTwilight, // #03045E
  },
  petdark: palette.deepTwilight,
} as const