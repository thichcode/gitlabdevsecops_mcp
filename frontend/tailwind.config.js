/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        gitlab: {
          orange: '#FC6D26',
          red: '#E24329',
          purple: '#6E49CB',
          navy: '#2E2E2E',
        },
      },
    },
  },
  plugins: [
    require('@tailwindcss/forms'),
  ],
} 