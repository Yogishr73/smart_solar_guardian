/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './lib/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      // ─── Brand color tokens ───────────────────────────────────────────────
      colors: {
        // Solar amber – primary accent
        solar: {
          50:  '#fffbeb',
          100: '#fef3c7',
          200: '#fde68a',
          300: '#fcd34d',
          400: '#fbbf24',
          500: '#f59e0b',
          600: '#d97706',
          700: '#b45309',
          800: '#92400e',
          900: '#78350f',
          950: '#451a03',
        },
        // Energy green – live / active states
        energy: {
          50:  '#ecfdf5',
          100: '#d1fae5',
          200: '#a7f3d0',
          300: '#6ee7b7',
          400: '#34d399',
          500: '#10b981',
          600: '#059669',
          700: '#047857',
          800: '#065f46',
          900: '#064e3b',
          950: '#022c22',
        },
        // Fault red – alerts / errors
        fault: {
          50:  '#fff1f2',
          100: '#ffe4e6',
          200: '#fecdd3',
          300: '#fda4af',
          400: '#fb7185',
          500: '#f43f5e',
          600: '#e11d48',
          700: '#be123c',
          800: '#9f1239',
          900: '#881337',
          950: '#4c0519',
        },
        // Void dark – panel / card backgrounds
        void: {
          50:  '#f0f4ff',
          100: '#dbe4ff',
          200: '#bac8ff',
          300: '#91a7ff',
          400: '#748ffc',
          500: '#5c7cfa',
          600: '#4c6ef5',
          700: '#4263eb',
          800: '#3b5bdb',
          900: '#364fc7',
          950: '#1e2c6e',
        },
        // Neutral slate – text, borders, surfaces
        slate: {
          850: '#1a1f2e',
          925: '#0d1117',
          975: '#080c12',
        },
      },

      // ─── Typography ───────────────────────────────────────────────────────
      fontFamily: {
        // Display: sharp, futuristic
        display: ['var(--font-display)', 'system-ui', 'sans-serif'],
        // Body: clean, readable
        body:    ['var(--font-body)',    'system-ui', 'sans-serif'],
        // Mono: data readouts
        mono:    ['var(--font-mono)',    'ui-monospace', 'monospace'],
      },
      fontSize: {
        '2xs': ['0.625rem', { lineHeight: '1rem' }],
        '10xl': ['10rem', { lineHeight: '1' }],
      },

      // ─── Spacing extras ──────────────────────────────────────────────────
      spacing: {
        '18': '4.5rem',
        '88': '22rem',
        '100': '25rem',
        '112': '28rem',
        '128': '32rem',
      },

      // ─── Border radius ───────────────────────────────────────────────────
      borderRadius: {
        '4xl': '2rem',
        '5xl': '2.5rem',
      },

      // ─── Box shadows ─────────────────────────────────────────────────────
      boxShadow: {
        'solar':       '0 0 20px rgba(245, 158, 11, 0.25), 0 0 60px rgba(245, 158, 11, 0.08)',
        'solar-lg':    '0 0 40px rgba(245, 158, 11, 0.35), 0 0 100px rgba(245, 158, 11, 0.12)',
        'energy':      '0 0 20px rgba(16, 185, 129, 0.25), 0 0 60px rgba(16, 185, 129, 0.08)',
        'fault':       '0 0 20px rgba(244, 63, 94, 0.3),  0 0 60px rgba(244, 63, 94, 0.10)',
        'card':        '0 1px 3px rgba(0,0,0,0.4), 0 4px 16px rgba(0,0,0,0.3)',
        'card-hover':  '0 4px 12px rgba(0,0,0,0.5), 0 12px 40px rgba(0,0,0,0.4)',
        'panel':       'inset 0 1px 0 rgba(255,255,255,0.05)',
        'inner-glow':  'inset 0 0 30px rgba(245, 158, 11, 0.06)',
      },

      // ─── Animations ──────────────────────────────────────────────────────
      keyframes: {
        'pulse-solar': {
          '0%, 100%': { opacity: '1', boxShadow: '0 0 20px rgba(245,158,11,0.4)' },
          '50%':       { opacity: '0.8', boxShadow: '0 0 40px rgba(245,158,11,0.7)' },
        },
        'scan-line': {
          '0%':   { transform: 'translateY(-100%)' },
          '100%': { transform: 'translateY(200%)' },
        },
        'data-stream': {
          '0%':   { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'flicker': {
          '0%, 95%, 100%': { opacity: '1' },
          '96%':           { opacity: '0.4' },
          '97%':           { opacity: '1' },
          '98%':           { opacity: '0.6' },
          '99%':           { opacity: '1' },
        },
        'orbit': {
          '0%':   { transform: 'rotate(0deg) translateX(80px) rotate(0deg)' },
          '100%': { transform: 'rotate(360deg) translateX(80px) rotate(-360deg)' },
        },
        'glow-pulse': {
          '0%, 100%': { opacity: '0.4' },
          '50%':      { opacity: '1' },
        },
        'slide-up-fade': {
          '0%':   { opacity: '0', transform: 'translateY(16px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'ticker': {
          '0%':   { transform: 'translateX(0)' },
          '100%': { transform: 'translateX(-50%)' },
        },
      },
      animation: {
        'pulse-solar':    'pulse-solar 2s ease-in-out infinite',
        'scan-line':      'scan-line 3s linear infinite',
        'data-stream':    'data-stream 0.4s ease-out forwards',
        'flicker':        'flicker 6s linear infinite',
        'orbit':          'orbit 8s linear infinite',
        'glow-pulse':     'glow-pulse 3s ease-in-out infinite',
        'slide-up-fade':  'slide-up-fade 0.5s ease-out forwards',
        'ticker':         'ticker 30s linear infinite',
      },

      // ─── Background patterns ─────────────────────────────────────────────
      backgroundImage: {
        'grid-dark':
          'linear-gradient(rgba(245,158,11,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(245,158,11,0.04) 1px, transparent 1px)',
        'grid-subtle':
          'linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)',
        'solar-radial':
          'radial-gradient(ellipse at 50% 0%, rgba(245,158,11,0.15) 0%, transparent 70%)',
        'hero-gradient':
          'radial-gradient(ellipse 80% 50% at 50% -10%, rgba(245,158,11,0.2) 0%, transparent 60%)',
        'card-gradient':
          'linear-gradient(135deg, rgba(255,255,255,0.04) 0%, rgba(255,255,255,0.01) 100%)',
      },
      backgroundSize: {
        'grid': '40px 40px',
      },

      // ─── Transitions ─────────────────────────────────────────────────────
      transitionDuration: {
        '400': '400ms',
        '600': '600ms',
        '800': '800ms',
      },
      transitionTimingFunction: {
        'spring': 'cubic-bezier(0.34, 1.56, 0.64, 1)',
        'expo':   'cubic-bezier(0.19, 1, 0.22, 1)',
      },

      // ─── Z-index scale ───────────────────────────────────────────────────
      zIndex: {
        '60': '60',
        '70': '70',
        '80': '80',
        '90': '90',
        '100': '100',
      },

      // ─── Screens ─────────────────────────────────────────────────────────
      screens: {
        'xs': '480px',
        '3xl': '1920px',
      },
    },
  },
  plugins: [
    // Scrollbar hiding utility
    function ({ addUtilities }) {
      addUtilities({
        '.scrollbar-hide': {
          '-ms-overflow-style': 'none',
          'scrollbar-width': 'none',
          '&::-webkit-scrollbar': { display: 'none' },
        },
        '.scrollbar-thin': {
          'scrollbar-width': 'thin',
          'scrollbar-color': 'rgba(245,158,11,0.3) transparent',
        },
        // Futuristic text effects
        '.text-glow-solar': {
          'text-shadow': '0 0 20px rgba(245,158,11,0.6), 0 0 40px rgba(245,158,11,0.3)',
        },
        '.text-glow-energy': {
          'text-shadow': '0 0 20px rgba(16,185,129,0.6), 0 0 40px rgba(16,185,129,0.3)',
        },
        '.text-glow-fault': {
          'text-shadow': '0 0 20px rgba(244,63,94,0.6), 0 0 40px rgba(244,63,94,0.3)',
        },
        // Hardware-accelerated layer promotion
        '.gpu': {
          transform: 'translateZ(0)',
          'will-change': 'transform',
        },
        // Clip-path utilities
        '.clip-panel': {
          'clip-path': 'polygon(0 0, calc(100% - 12px) 0, 100% 12px, 100% 100%, 0 100%)',
        },
        '.clip-panel-lg': {
          'clip-path': 'polygon(0 0, calc(100% - 20px) 0, 100% 20px, 100% 100%, 0 100%)',
        },
      });
    },
  ],
};
