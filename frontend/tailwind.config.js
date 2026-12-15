/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Manrope', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        surface: {
          canvas: 'var(--bg-canvas)',
          subtle: 'var(--bg-subtle)',
          card: 'var(--bg-card)',
          dark: 'var(--bg-dark)',
          darkElevated: 'var(--bg-dark-elevated)',
        },
        ink: {
          primary: 'var(--text-primary)',
          secondary: 'var(--text-secondary)',
          muted: 'var(--text-muted)',
          inverse: 'var(--text-inverse)',
        },
        line: {
          DEFAULT: 'var(--border-default)',
          strong: 'var(--border-strong)',
          dark: 'var(--border-dark)',
        },
        silver: {
          DEFAULT: 'var(--silver-accent)',
          soft: 'var(--silver-soft)',
        },
      },
    },
  },
  plugins: [],
};
