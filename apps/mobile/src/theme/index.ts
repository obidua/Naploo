// Naploo Design System — White & Teal Premium Theme (numerology-aligned)
export const Colors = {
  light: {
    primary: '#0d9488',        // Teal 600
    primaryLight: '#2dd4bf',   // Teal 400
    primaryDark: '#0f766e',    // Teal 700
    secondary: '#14b8a6',      // Teal 500
    secondaryLight: '#5eead4', // Teal 300
    // Gold accent = number 1 (Surya): prosperity. Use for highlights / fills;
    // use accentDark for text on cream (accent itself is too light for text).
    accent: '#f59e0b',
    accentLight: '#fcd34d',
    accentDark: '#b45309',

    // Warm cream = number 2 (Chandra): calm, replaces cold white/grey
    background: '#faf9f6',
    surface: '#f4f1ea',
    surfaceElevated: '#ffffff',
    card: '#ffffff',

    text: '#0f172a',          // Slate 900
    textSecondary: '#475569',  // Slate 600
    textTertiary: '#94a3b8',   // Slate 400
    textInverse: '#ffffff',

    border: '#e7e2d6',         // Warm sand
    borderLight: '#f0ece2',
    divider: '#e7e2d6',

    success: '#10b981',
    successLight: '#d1fae5',
    warning: '#f59e0b',
    warningLight: '#fef3c7',
    error: '#ef4444',
    errorLight: '#fee2e2',
    info: '#3b82f6',
    infoLight: '#dbeafe',

    inputBg: '#ffffff',
    inputBorder: '#d6cfbd',
    inputFocus: '#0d9488',

    tabBar: '#ffffff',
    tabBarBorder: '#e7e2d6',
    tabActive: '#0d9488',
    tabInactive: '#94a3b8',

    skeleton: '#ece7da',
    overlay: 'rgba(15, 23, 42, 0.5)',

    starFilled: '#f59e0b',
    starEmpty: '#e7e2d6',

    badge: '#ef4444',
    badgeText: '#ffffff',
  },
  dark: {
    primary: '#2dd4bf',        // Bright teal in dark mode
    primaryLight: '#5eead4',
    primaryDark: '#14b8a6',
    secondary: '#5eead4',
    secondaryLight: '#99f6e4',
    accent: '#fbbf24',
    accentLight: '#fcd34d',
    accentDark: '#fde68a',

    background: '#042f2e',     // Deep teal-black
    surface: '#0b3b38',        // Dark teal surface
    surfaceElevated: '#115e59', // Elevated teal
    card: '#0b3b38',

    text: '#f0fdfa',
    textSecondary: '#99f6e4',
    textTertiary: '#5f8a86',
    textInverse: '#042f2e',

    border: '#115e59',
    borderLight: '#0b3b38',
    divider: '#115e59',

    success: '#34d399',
    successLight: '#064e3b',
    warning: '#fbbf24',
    warningLight: '#78350f',
    error: '#f87171',
    errorLight: '#7f1d1d',
    info: '#60a5fa',
    infoLight: '#1e3a5f',

    inputBg: '#0b3b38',
    inputBorder: '#115e59',
    inputFocus: '#2dd4bf',

    tabBar: '#0b3b38',
    tabBarBorder: '#115e59',
    tabActive: '#2dd4bf',
    tabInactive: '#5f8a86',

    skeleton: '#115e59',
    overlay: 'rgba(0, 0, 0, 0.7)',

    starFilled: '#fbbf24',
    starEmpty: '#115e59',

    badge: '#ef4444',
    badgeText: '#ffffff',
  },
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
  '3xl': 32,
  '4xl': 40,
  '5xl': 48,
  '6xl': 64,
};

export const BorderRadius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 28,
  full: 999,
};

export const FontSize = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 18,
  xl: 22,
  '2xl': 26,
  '3xl': 32,
  '4xl': 38,
  '5xl': 50,
};

export const FontWeight = {
  regular: '400' as const,
  medium: '500' as const,
  semibold: '600' as const,
  bold: '700' as const,
  extrabold: '800' as const,
};

export const Shadow = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 5,
  },
  xl: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 8,
  },
};
