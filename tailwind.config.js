/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: '#0F3D2E',
        'on-primary': '#FFFFFF',
        emerald: '#10B981',
        'on-emerald': '#002113',
        lime: '#A3E635',
        'on-lime': '#121F00',
        mint: '#F0FDF4',
        'on-mint': '#0B1F17',
        surface: '#FFFFFF',
        'on-surface': '#0B1F17',
        'surface-muted': '#EBF3ED',
        'on-surface-muted': '#4E6359',
        'surface-deep': '#002116',
        'on-surface-deep': '#F4FFF7',
        outline: '#80968A',
        'outline-variant': '#D1E8DB',
        'status-success-bg': '#CCFBE5',
        'status-success-text': '#0F3D2E',
        'status-warning-bg': '#FFEDE3',
        'status-warning-text': '#904D00',
        'status-danger-bg': '#FFEDEA',
        'status-danger-text': '#93000B',
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        sans: ['"Inter"', 'system-ui', 'sans-serif'],
        mono: ['"Geist Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        soft: '0 10px 30px rgba(2, 33, 22, 0.08)',
        elevated: '0 20px 50px rgba(2, 33, 22, 0.14)',
      },
    },
  },
  plugins: [],
};
