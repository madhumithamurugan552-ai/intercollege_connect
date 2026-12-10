/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        'background-abyss': '#FFFFFF',
        'background-horizon': '#FFF9F8',
        'electric-blue': '#A84240',
        'on-electric-blue': '#FFFFFF',
        'cyber-cyan': '#C87C79',
        'on-cyber-cyan': '#390A0B',
        'neon-purple': '#8D4C49',
        'on-neon-purple': '#FFFFFF',
        primary: '#A84240',
        'on-primary': '#FFFFFF',
        secondary: '#AA6461',
        'on-secondary': '#070707',
        tertiary: '#785654',
        'on-tertiary': '#FFFFFF',
        surface: '#FFFFFF',
        'surface-container': '#FFF5F4',
        'on-surface': '#1B1B20',
        'on-surface-variant': '#5F5E64',
        outline: '#E4E1E8',
        'outline-variant': '#F0ECEB',
        success: '#16A34A',
        warning: '#D97706',
        error: '#BA1A1A'
      },
      fontFamily: {
        sans: ['Instrument Sans', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Instrument Sans', 'sans-serif'],
        mono: ['Spline Sans Mono', 'ui-monospace', 'monospace']
      },
      borderRadius: { sm: '8px', DEFAULT: '12px', md: '12px', lg: '16px', xl: '24px', full: '9999px' },
      spacing: { xs: '4px', sm: '8px', md: '16px', lg: '24px', xl: '32px', '2xl': '48px', '3xl': '64px' },
      boxShadow: { glow: '0 0 28px rgba(168,66,64,.18)' }
    }
  },
  plugins: []
};
