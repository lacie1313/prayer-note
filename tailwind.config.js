/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        'rose-quartz': 'var(--rose-quartz)',
        'deep-rose': 'var(--deep-rose)',
        bg: 'var(--bg)',
        card: 'var(--card)',
        ink: 'var(--ink)',
        'ink-2': 'var(--ink-2)',
        hairline: 'var(--hairline)',
        fill: 'var(--fill)',
        danger: 'var(--danger)',
      },
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', '"Apple SD Gothic Neo"', 'Pretendard', '"Noto Sans KR"', 'system-ui', 'sans-serif'],
      },
      borderRadius: { group: '14px' },
    },
  },
  plugins: [],
}
