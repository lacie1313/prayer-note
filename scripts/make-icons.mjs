// public/favicon.svg와 같은 하트로 PWA 아이콘 PNG를 만듭니다. (Playwright 필요)
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')
import { mkdirSync } from 'node:fs'

const HEART = 'M50 88C22 68 7 51 10 31 13 15 31 8 45 21c3 3 5 4 6 2C61 9 83 9 90 27c6 18-9 38-40 61Z'
const svg = (scale, rounded) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100%" height="100%">
  <defs><filter id="ink" x="-10%" y="-10%" width="120%" height="120%">
    <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="n"/>
    <feDisplacementMap in="SourceGraphic" in2="n" scale="1.6"/></filter></defs>
  <rect width="100" height="100" ${rounded ? 'rx="22"' : ''} fill="#FDF0F0"/>
  <g transform="translate(${50 - 50 * scale} ${52 - 50 * scale}) scale(${scale}) rotate(-6 50 50)" filter="url(#ink)">
    <path d="${HEART}" fill="#E7A3A8"/>
    <path d="${HEART}" fill="#C9767E" opacity=".35" transform="translate(5 6) scale(.9)"/>
  </g>
</svg>`

const out = [
  ['icon-192.png', 192, 0.72],
  ['icon-512.png', 512, 0.72],
  ['icon-maskable-512.png', 512, 0.56], // 안전 영역 안쪽으로
  ['apple-touch-icon.png', 180, 0.72],
]
mkdirSync('public/icons', { recursive: true })
const browser = await chromium.launch()
const page = await browser.newPage()
for (const [name, size, scale] of out) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(`<html><body style="margin:0">${svg(scale, false)}</body></html>`)
  await page.screenshot({ path: `public/icons/${name}`, omitBackground: false })
}
await browser.close()
console.log('icons done')
