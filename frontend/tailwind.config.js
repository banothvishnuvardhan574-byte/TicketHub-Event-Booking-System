/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Sora', 'Inter', 'sans-serif'],
      },
      colors: {
        // Default "green combo" brand palette (emerald → lime).
        // Pink/violet and ocean combos are switched at runtime via
        // <html data-theme> + CSS variables in src/index.css.
        brand: {
          50: '#ecfdf5',
          100: '#d1fae5',
          500: '#10b981',
          600: '#059669',
          700: '#047857',
        },
      },
      boxShadow: {
        card: '0 10px 30px -12px rgba(6, 78, 59, 0.18)',
        lift: '0 22px 45px -18px rgba(6, 78, 59, 0.35)',
      },
    },
  },
  plugins: [],
};
