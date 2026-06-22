/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Accent principal — violet → pink (stil Fortexa / Cyscale)
        primary: {
          50:  '#f5f3ff',
          100: '#ede9fe',
          200: '#ddd6fe',
          300: '#c4b5fd',
          400: '#a78bfa', // light variant — text/icoane pe fundal dark
          500: '#7c3aed', // accent purple
          600: '#6d28d9',
          700: '#5b21b6',
          800: '#4c1d95',
          900: '#2e1065',
        },
        accent: {
          purple: '#7c3aed',
          'purple-l': '#a78bfa',
          pink: '#ec4899',
          'pink-l': '#f472b6',
        },
        // Culori semantice — Security Score
        score: {
          critical: '#ef4444',
          warning: '#f59e0b',
          good: '#10b981',
        },
        danger: { 500: '#ef4444', 600: '#dc2626' },
        warning: { 500: '#f59e0b', 600: '#d97706' },
        success: { 500: '#10b981', 600: '#059669' },
        chart: { blue: '#38bdf8', orange: '#f97316' },
        // Suprafețe — 5 nivele de adâncime
        surface: '#0f1117',        // bg-page
        'surface-2': '#1a1b2e',    // bg-card
        'surface-3': '#1e2035',    // bg-element
        'surface-root': '#070810', // cel mai întunecat
        'surface-hover': '#252842',
        line: '#2e3155',           // border
        'line-subtle': '#1e2035',  // border subtle
      },
      backgroundImage: {
        'gradient-main': 'linear-gradient(135deg, #7c3aed, #ec4899)',
      },
      keyframes: {
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
      animation: {
        shimmer: 'shimmer 1.5s infinite',
      },
    },
  },
  plugins: [],
}
