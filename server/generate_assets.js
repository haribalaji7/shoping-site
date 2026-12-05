const fs = require('fs');
const path = require('path');

const outDir = path.join(__dirname, '..', 'client', 'public', 'images');
fs.mkdirSync(outDir, { recursive: true });

const assets = {
  'cat-keyboards.svg': { title: 'KEYBOARDS', sub: 'CNC 6063 ALUMINUM', shape: `<rect x="110" y="150" width="380" height="140" rx="14" fill="#1A1A22" stroke="#E5A93C" stroke-width="2"/><rect x="130" y="170" width="340" height="100" rx="8" fill="#101015"/><circle cx="445" cy="195" r="14" fill="#E5A93C" opacity="0.9"/>` },
  'cat-audio.svg': { title: 'STUDIO AUDIO', sub: 'CLASS-A & PLANAR', shape: `<rect x="160" y="130" width="280" height="160" rx="16" fill="#1A1A22" stroke="#E5A93C" stroke-width="2"/><circle cx="240" cy="210" r="42" fill="#101015" stroke="#3F3F4E" stroke-width="3"/><circle cx="365" cy="210" r="24" fill="#E5A93C" opacity="0.85"/>` },
  'cat-lighting.svg': { title: 'DESK LIGHTING', sub: 'RA > 97 OPTICS', shape: `<rect x="120" y="160" width="360" height="22" rx="11" fill="#1A1A22" stroke="#E5A93C" stroke-width="2"/><polygon points="150,182 450,182 510,290 90,290" fill="url(#glow)" opacity="0.35"/>` },
  'cat-carry.svg': { title: 'EVERYDAY CARRY', sub: '1680D & TITANIUM', shape: `<rect x="200" y="110" width="200" height="210" rx="28" fill="#1A1A22" stroke="#E5A93C" stroke-width="2"/><line x1="200" y1="185" x2="400" y2="185" stroke="#3F3F4E" stroke-width="3"/><rect x="275" y="172" width="50" height="26" rx="6" fill="#E5A93C"/>` },
  'prod-k1.svg': { title: 'MONOLITH K1', sub: '75% GASKET MOUNT', shape: `<rect x="85" y="140" width="430" height="160" rx="16" fill="#181820" stroke="#E5A93C" stroke-width="2.5"/><rect x="105" y="160" width="390" height="120" rx="8" fill="#0E0E13"/><circle cx="465" cy="188" r="16" fill="#E5A93C"/><rect x="120" y="245" width="180" height="18" rx="4" fill="#2A2A35"/>` },
  'prod-k1-alt.svg': { title: 'K1 SIDE PROFILE', sub: '6.5° TYPING ANGLE', shape: `<polygon points="100,250 500,190 500,260 100,280" fill="#181820" stroke="#E5A93C" stroke-width="2"/><circle cx="470" cy="195" r="12" fill="#E5A93C"/>` },
  'prod-k2.svg': { title: 'MACRO DECK', sub: '21-KEY + DUAL ENCODER', shape: `<rect x="190" y="120" width="220" height="200" rx="16" fill="#181820" stroke="#E5A93C" stroke-width="2"/><circle cx="240" cy="160" r="16" fill="#E5A93C"/><circle cx="360" cy="160" r="16" fill="#3F3F4E"/>` },
  'prod-a1.svg': { title: 'AURA-1 DAC/AMP', sub: 'DUAL ES9039Q2M', shape: `<rect x="130" y="145" width="340" height="130" rx="12" fill="#181820" stroke="#E5A93C" stroke-width="2"/><circle cx="400" cy="210" r="34" fill="#101015" stroke="#E5A93C" stroke-width="2.5"/><circle cx="200" cy="210" r="12" fill="#3F3F4E"/>` },
  'prod-a2.svg': { title: 'PULSE-M MONITORS', sub: 'KEVLAR + AMT RIBBON', shape: `<rect x="135" y="110" width="140" height="200" rx="14" fill="#181820" stroke="#E5A93C" stroke-width="2"/><circle cx="205" cy="235" r="42" fill="#101015" stroke="#3F3F4E" stroke-width="3"/><rect x="325" y="110" width="140" height="200" rx="14" fill="#181820" stroke="#E5A93C" stroke-width="2"/><circle cx="395" cy="235" r="42" fill="#101015" stroke="#3F3F4E" stroke-width="3"/>` },
  'prod-l1.svg': { title: 'LUMEN-X BAR', sub: 'ASYMMETRIC OPTICS', shape: `<rect x="90" y="150" width="420" height="24" rx="12" fill="#181820" stroke="#E5A93C" stroke-width="2"/><polygon points="120,174 480,174 540,300 60,300" fill="url(#glow)" opacity="0.4"/>` },
  'prod-l2.svg': { title: 'ARC-01 LAMP', sub: 'MACHINED ALUMINUM', shape: `<line x1="180" y1="290" x2="260" y2="140" stroke="#E5A93C" stroke-width="6" stroke-linecap="round"/><line x1="260" y1="140" x2="420" y2="170" stroke="#E5A93C" stroke-width="6" stroke-linecap="round"/><rect x="140" y="285" width="90" height="18" rx="6" fill="#2A2A35"/>` },
  'prod-c1.svg': { title: 'TRANSIT-20 PACK', sub: '1680D BALLISTIC NYLON', shape: `<rect x="195" y="95" width="210" height="235" rx="32" fill="#181820" stroke="#E5A93C" stroke-width="2"/><rect x="265" y="175" width="70" height="28" rx="6" fill="#E5A93C"/>` },
  'prod-c2.svg': { title: 'TI-02 TITANIUM PEN', sub: 'GRADE-5 TI-6AL-4V', shape: `<rect x="130" y="196" width="320" height="24" rx="12" fill="#181820" stroke="#E5A93C" stroke-width="2"/><polygon points="450,196 490,208 450,220" fill="#E5A93C"/>` }
};

for (const [filename, cfg] of Object.entries(assets)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 420" width="600" height="420">
  <defs>
    <radialGradient id="bg" cx="50%" cy="45%" r="65%">
      <stop offset="0%" stop-color="#1E1E26"/>
      <stop offset="100%" stop-color="#0B0B0F"/>
    </radialGradient>
    <linearGradient id="glow" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#E5A93C" stop-opacity="0.7"/>
      <stop offset="100%" stop-color="#E5A93C" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect width="600" height="420" fill="url(#bg)"/>
  <g>${cfg.shape}</g>
  <text x="300" y="365" text-anchor="middle" fill="#F4F4F6" font-family="system-ui, -apple-system, sans-serif" font-size="16" font-weight="700" letter-spacing="3">${cfg.title}</text>
  <text x="300" y="388" text-anchor="middle" fill="#8E8E98" font-family="system-ui, -apple-system, sans-serif" font-size="11" font-weight="500" letter-spacing="2">${cfg.sub}</text>
</svg>`;
  fs.writeFileSync(path.join(outDir, filename), svg, 'utf8');
}
console.log('Generated', Object.keys(assets).length, 'studio SVG assets.');
