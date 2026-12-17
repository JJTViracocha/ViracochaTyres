/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: { 50: '#fbf1f3', 100: '#f6dde1', 200: '#eab9c1', 300: '#dc8e9b', 400: '#c85a6d', 500: '#b03349', 600: '#9d1a2e', 700: '#8a1527', 800: '#6f1120', 900: '#560d19' },
      },
    },
  },
  plugins: [],
};
