import { Platform } from 'react-native';

// Customer portal design system: warm cream, forest green and restrained brass accents.
export const Colors = {
  light: {
    primaryContrast: '#ffffff',
    surfaceTint: '#e9f1e6',
    hero: '#004d3b',
    heroEnd: '#153e2f',
    onHero: '#fffdf5',
    onHeroMuted: '#cfdfcf',
    primary: '#004d3b',        // Teal 600
    primaryLight: '#2b8065',   // Teal 400
    primaryDark: '#003c2e',    // Teal 700
    secondary: '#32725b',      // Teal 500
    secondaryLight: '#cfe1d0', // Teal 300
    // Gold accent = number 1 (Surya): prosperity. Use for highlights / fills;
    // use accentDark for text on cream (accent itself is too light for text).
    accent: '#c29238',
    accentLight: '#fcd34d',
    accentDark: '#8a601a',

    // Warm cream = number 2 (Chandra): calm, replaces cold white/grey
    background: '#faf8f5',
    surface: '#f0ede5',
    surfaceElevated: '#ffffff',
    card: '#ffffff',

    text: '#17301f',          // Slate 900
    textSecondary: '#4a554d',  // Slate 600
    textTertiary: '#6a756b',   // Slate 400
    textInverse: '#ffffff',

    border: '#e7e1d4',         // Warm sand
    borderLight: '#ece7dc',
    divider: '#e7e1d4',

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
    inputFocus: '#004d3b',

    tabBar: '#fffdf8',
    tabBarBorder: '#e7e1d4',
    tabActive: '#004d3b',
    tabInactive: '#6a756b',

    skeleton: '#ece7da',
    overlay: 'rgba(14, 29, 20, 0.48)',

    starFilled: '#f59e0b',
    starEmpty: '#e7e2d6',

    badge: '#ef4444',
    badgeText: '#ffffff',
  },
  dark: {
    primaryContrast: '#062d24',
    surfaceTint: '#203c2e',
    hero: '#0b2018',
    heroEnd: '#163e2d',
    onHero: '#fffdf5',
    onHeroMuted: '#bfcec1',
    primary: '#2dd4bf',        // Bright teal in dark mode
    primaryLight: '#5eead4',
    primaryDark: '#14b8a6',
    secondary: '#5eead4',
    secondaryLight: '#99f6e4',
    accent: '#fbbf24',
    accentLight: '#fcd34d',
    accentDark: '#fde68a',

    background: '#0c2018',     // Deep teal-black
    surface: '#152d22',        // Dark teal surface
    surfaceElevated: '#203c2e', // Elevated teal
    card: '#152d22',

    text: '#f7f4eb',
    textSecondary: '#bfcec1',
    textTertiary: '#9aad9c',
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

export const Typography = {
  heading: Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia' }),
  body: Platform.select({ ios: 'System', android: 'sans-serif', default: 'system-ui' }),
};
