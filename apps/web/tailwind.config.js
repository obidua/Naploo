/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        teal: {
          50: '#effaf4',
          100: '#d6f3e3',
          200: '#aee6c8',
          300: '#78d3a6',
          400: '#3dba80',
          500: '#17996a',
          600: '#0e7a4e',
          700: '#0b5d3b',
          800: '#094a30',
          900: '#073a26',
          950: '#03231a',
        },
        primary: {
          50: '#effaf4',
          100: '#d6f3e3',
          200: '#aee6c8',
          300: '#78d3a6',
          400: '#3dba80',
          500: '#17996a',
          600: '#0e7a4e',
          700: '#0b5d3b',
          800: '#094a30',
          900: '#073a26',
          950: '#03231a',
        },
        // Numerology palette: gold = 1 (Surya), cream = 2 (Chandra)
        gold: {
          300: '#fcd34d',
          400: '#fbbf24',
          500: '#f59e0b',
          600: '#d97706',
          700: '#b45309',
        },
        cream: {
          50: '#faf9f6',
          100: '#f4f1ea',
          200: '#e7e2d6',
          300: '#d6cfbd',
        },
        naploo: {
          // Primary brand colors
          primary: '#17996a',
          secondary: '#0b5d3b',
          accent: '#f4b860',
          // Dark theme
          dark: {
            DEFAULT: '#0c1f24',
            50: '#123038',
            100: '#173b43',
            200: '#1f2937',
            300: '#374151',
          },
          // Light accents
          light: {
            DEFAULT: '#f8fafc',
            50: '#ffffff',
            100: '#f1f5f9',
            200: '#e2e8f0',
          },
          // Gradients endpoints
          gradient: {
            start: '#14b8a6',
            middle: '#0f766e',
            end: '#f4b860',
          },
          // Status colors
          success: '#10b981',
          warning: '#f59e0b',
          error: '#ef4444',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Bricolage Grotesque', 'Plus Jakarta Sans', 'Inter', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
        'gradient-conic': 'conic-gradient(from 180deg at 50% 50%, var(--tw-gradient-stops))',
        'hero-pattern': 'url("/patterns/hero-bg.svg")',
        'grid-pattern': 'url("/patterns/grid.svg")',
        'noise': 'url("/patterns/noise.png")',
      },
      animation: {
        'float': 'float 6s ease-in-out infinite',
        'float-slow': 'float 8s ease-in-out infinite',
        'pulse-slow': 'pulse 4s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'gradient': 'gradient 8s linear infinite',
        'shimmer': 'shimmer 2s linear infinite',
        'glow': 'glow 2s ease-in-out infinite alternate',
        'slide-up': 'slideUp 0.5s ease-out',
        'slide-down': 'slideDown 0.5s ease-out',
        'fade-in': 'fadeIn 0.5s ease-out',
        'scale-in': 'scaleIn 0.3s ease-out',
        'spin-slow': 'spin 8s linear infinite',
        'bounce-slow': 'bounce 3s infinite',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-20px)' },
        },
        gradient: {
          '0%, 100%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        glow: {
          '0%': { boxShadow: '0 0 20px rgba(99, 102, 241, 0.3)' },
          '100%': { boxShadow: '0 0 40px rgba(99, 102, 241, 0.6)' },
        },
        slideUp: {
          '0%': { transform: 'translateY(20px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        slideDown: {
          '0%': { transform: 'translateY(-20px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        scaleIn: {
          '0%': { transform: 'scale(0.95)', opacity: '0' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
      },
      boxShadow: {
        'glow': '0 0 20px rgba(20, 184, 166, 0.3)',
        'glow-lg': '0 0 40px rgba(20, 184, 166, 0.4)',
        'glow-cyan': '0 0 20px rgba(6, 182, 212, 0.3)',
        'inner-glow': 'inset 0 0 20px rgba(20, 184, 166, 0.1)',
        'glass': '0 8px 32px rgba(0, 0, 0, 0.1)',
        'glass-lg': '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
        'neon': '0 0 5px theme(colors.primary.400), 0 0 20px theme(colors.primary.600)',
      },
      backdropBlur: {
        xs: '2px',
      },
      borderRadius: {
        '4xl': '2rem',
        '5xl': '2.5rem',
      },
    },
  },
  plugins: [],
};
