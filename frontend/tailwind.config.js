/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        bg: {
          primary: '#080c14',
          secondary: '#0d1421',
          tertiary: '#111827',
          card: '#0f1923',
          hover: '#1a2535',
        },
        accent: {
          cyan: '#00d4ff',
          green: '#00ff9d',
          red: '#ff3b5c',
          orange: '#ff8c42',
          yellow: '#ffd60a',
          purple: '#9d4edd',
        },
        border: {
          primary: '#1e2d3d',
          glow: '#00d4ff33',
        },
        text: {
          primary: '#e2e8f0',
          secondary: '#8b9ab5',
          muted: '#4a5568',
        },
        severity: {
          critical: '#ff3b5c',
          high: '#ff8c42',
          medium: '#ffd60a',
          low: '#00ff9d',
          info: '#00d4ff',
        }
      },
      fontFamily: {
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Space Grotesk', 'Inter', 'sans-serif'],
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'scan': 'scan 2s linear infinite',
        'glow': 'glow 2s ease-in-out infinite alternate',
        'slide-in': 'slideIn 0.3s ease-out',
        'fade-in': 'fadeIn 0.2s ease-out',
      },
      keyframes: {
        scan: {
          '0%': { transform: 'translateY(-100%)' },
          '100%': { transform: 'translateY(100%)' },
        },
        glow: {
          'from': { boxShadow: '0 0 5px #00d4ff44' },
          'to': { boxShadow: '0 0 20px #00d4ff88, 0 0 40px #00d4ff44' },
        },
        slideIn: {
          'from': { transform: 'translateX(-10px)', opacity: '0' },
          'to': { transform: 'translateX(0)', opacity: '1' },
        },
        fadeIn: {
          'from': { opacity: '0' },
          'to': { opacity: '1' },
        }
      },
      boxShadow: {
        'glow-cyan': '0 0 20px rgba(0, 212, 255, 0.3)',
        'glow-red': '0 0 20px rgba(255, 59, 92, 0.3)',
        'glow-green': '0 0 20px rgba(0, 255, 157, 0.3)',
        'card': '0 4px 24px rgba(0, 0, 0, 0.4)',
      }
    },
  },
  plugins: [],
}
