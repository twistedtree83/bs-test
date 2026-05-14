/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Naval / sketchbook palette: muted inks and watercolour washes.
        paper: {
          50: '#fbf7ee', // page base — warm cream
          100: '#f4ecd8',
          200: '#e7dab9',
        },
        ink: {
          DEFAULT: '#1d2733',
          soft: '#3a4452',
          fade: '#6c7585',
        },
        sea: {
          50: '#e8eef3',
          200: '#b1c5d4',
          500: '#5b7e95',
          700: '#365062',
          900: '#1a2a35',
        },
        hit: '#a8311a',
        miss: '#4a6e88',
      },
      fontFamily: {
        hand: ['"Caveat"', '"Patrick Hand"', 'cursive'],
        body: ['"Inter"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        binding: 'inset 0 0 24px rgba(20, 14, 0, 0.45)',
      },
    },
  },
  plugins: [],
};
