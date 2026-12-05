// Renders the app icon (three soft overlapping circles: iron, mask, magnesium)
// into the PNG sizes iOS and Android need. Run with: npm run icons
import sharp from 'sharp';
import { writeFileSync } from 'node:fs';

const mark = (scale = 1) => {
  const s = (n) => (n * scale + (1 - scale) * 256).toFixed(1);
  const r = (88 * scale).toFixed(1);
  return `
  <g style="mix-blend-mode:multiply">
    <circle cx="${s(206)}" cy="${s(222)}" r="${r}" fill="#A9BBA1" opacity="0.9"/>
    <circle cx="${s(306)}" cy="${s(222)}" r="${r}" fill="#DDB1AF" opacity="0.9"/>
    <circle cx="${s(256)}" cy="${s(306)}" r="${r}" fill="#C3B6D3" opacity="0.9"/>
  </g>`;
};

const icon = (scale, rounded) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" ${rounded ? 'rx="112"' : ''} fill="#FAF7F2"/>
  ${mark(scale)}
</svg>`;

writeFileSync('public/icons/favicon.svg', icon(1, true));
const full = Buffer.from(icon(1, false));
const safe = Buffer.from(icon(0.72, false));
await sharp(full).resize(180, 180).png().toFile('public/icons/apple-touch-icon.png');
await sharp(full).resize(192, 192).png().toFile('public/icons/icon-192.png');
await sharp(full).resize(512, 512).png().toFile('public/icons/icon-512.png');
await sharp(safe).resize(512, 512).png().toFile('public/icons/icon-maskable-512.png');
// iPhone app icon (iOS adds the rounded corners itself, so no transparency).
await sharp(full).resize(1024, 1024).flatten({ background: '#FAF7F2' }).png().toFile('ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png').catch(() => {});
console.log('icons written');
