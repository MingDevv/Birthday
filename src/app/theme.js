/** Theme B "ฝันพาสเทล". */
export const PALETTE = {
  bg: ['#120a2e', '#3a1f6b', '#b5649c', '#f3b3c4'],
  dust: ['#c9b6ff', '#ffb8dc', '#ff9ccf', '#a9d4ff', '#e7d9ff'],
  warm: ['#ffe2b8', '#ffd0a0'],
  flash: '#ffbee1',
  ink: '#fff4fa',
  glow: 'rgba(255,190,230,.8)'
};

export function applyCssVars(root = document.documentElement) {
  const [b0, b1, b2, b3] = PALETTE.bg;
  Object.entries({ '--bg0': b0, '--bg1': b1, '--bg2': b2, '--bg3': b3, '--ink': PALETTE.ink, '--glow': PALETTE.glow, '--pink': PALETTE.dust[2], '--lav': PALETTE.dust[0], '--warm': PALETTE.warm[0] })
    .forEach(([k, v]) => root.style.setProperty(k, v));
}
