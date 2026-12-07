module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{vue,js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        // Plant Passport: Archivo (variable width axis) for everything set in
        // type; Azeret Mono for machine lines, stamps and counters.
        display: ['Archivo', 'Arial Narrow', 'sans-serif'],
        sans: ['Archivo', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'sans-serif'],
        mono: ['"Azeret Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      colors: {
        // Booklet greens: the ramp tops out at the passport cover colour.
        garden: {
          50: '#eef1e4',
          100: '#dde5d0',
          200: '#bfcdb0',
          300: '#93a98a',
          400: '#5f7f62',
          500: '#3a6346',
          600: '#2b4f38',
          700: '#1f3d2b',
          800: '#183123',
          900: '#11241a',
          soil: '#e8ebdf',
          sprout: '#dde5d0',
          leaf: '#93a98a',
          growth: '#3a6346',
          lush: '#1f3d2b',
          paper: '#f7f8f1',
          canvas: '#eef1e4',
        },
        // Green-grey neutrals so every stone-* utility sits on the page tint.
        stone: {
          50: '#f4f5ee',
          100: '#e8ebdf',
          200: '#d6dbcb',
          300: '#b4bca9',
          400: '#667063',
          500: '#56645a',
          600: '#434d41',
          700: '#343c33',
          800: '#252b25',
          900: '#1b211d',
          950: '#121612',
        },
        cover: '#1f3d2b',
        'cover-rule': '#3d5a47',
        gold: { DEFAULT: '#d8b65c', soft: '#e9cf7d', deep: '#8a6a1f' },
        ink: '#1b211d',
        muted: '#56645a',
        page: '#eef1e4',
        paper: '#f7f8f1',
        official: '#c2362b',
        // Hairline rule on the page.
        line: '#c9cfbd',
      },
      borderRadius: {
        // Paper corners: barely softened, never pills (rounded-full stays for
        // dots and avatars).
        sm: '1px',
        DEFAULT: '2px',
        md: '2px',
        lg: '3px',
        xl: '3px',
        '2xl': '4px',
        '3xl': '6px',
      },
      boxShadow: {
        // Paper lies flat: surfaces separate with rules, not lift.
        card: 'none',
        'card-hover': 'none',
        hero: 'none',
        pill: 'none',
        // Tailwind defaults flattened too: overlays separate with an ink rule.
        sm: 'none',
        DEFAULT: 'none',
        md: 'none',
        lg: 'none',
        xl: 'none',
        '2xl': 'none',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        'grow-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        sprout: {
          '0%': { opacity: '0', transform: 'translateY(4px) scale(0.7)' },
          '60%': { opacity: '1', transform: 'translateY(-1px) scale(1.06)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        sway: {
          '0%, 100%': { transform: 'rotate(-2.5deg)' },
          '50%': { transform: 'rotate(2.5deg)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        breathe: {
          '0%, 100%': { opacity: '0.55', transform: 'scale(1)' },
          '50%': { opacity: '1', transform: 'scale(1.12)' },
        },
        // The one authored moment: a visa stamp pressed onto the page.
        stamp: {
          '0%': { opacity: '0', transform: 'scale(1.15) rotate(var(--stamp-rot, -14deg))' },
          '100%': { opacity: '1', transform: 'scale(1) rotate(var(--stamp-rot, -14deg))' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.16s ease-out both',
        'grow-in': 'grow-in 0.16s ease-out both',
        sprout: 'sprout 0.5s cubic-bezier(0.22, 1, 0.36, 1) both',
        sway: 'sway 3.5s ease-in-out infinite',
        shimmer: 'shimmer 1.8s linear infinite',
        breathe: 'breathe 2.4s ease-in-out infinite',
        stamp: 'stamp 0.22s cubic-bezier(0.22, 1, 0.36, 1) both',
      },
    },
  },
  plugins: [],
}
