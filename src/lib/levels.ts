// Inês's pack design: each level has its own colour, each topic its own pattern.
// The cover colour follows the pack's level automatically; Inês only picks the pattern.
export type Tone = { code: string; name: string; bg: string; ink: string; cls: string; finder: [string, string] };
export const TONES: Tone[] = [
  { code: 'A1', name: 'Beginner', bg: '#1A4734', ink: '#F7E89C', cls: 'lv-a1', finder: ["I'm new to Portuguese", 'or I know a few words'] },
  { code: 'A2', name: 'Elementary', bg: '#7FA35A', ink: '#12382A', cls: 'lv-a2', finder: ['I can introduce myself', 'and order in a café'] },
  { code: 'B1', name: 'Intermediate', bg: '#3B5683', ink: '#FEF5CB', cls: 'lv-b1', finder: ['I can talk about my week', 'and want to sound natural'] },
  { code: 'B2', name: 'Upper intermediate', bg: '#7EA1CD', ink: '#1E3456', cls: 'lv-b2', finder: ['I can follow most conversations', 'and want to speak with ease'] },
  { code: 'C1', name: 'Advanced', bg: '#6D874B', ink: '#FEF5CB', cls: 'lv-c1', finder: ['I speak well', 'and want to polish the details'] },
];
/** Levels a pack covers: "A1–A2" → ['A1', 'A2']. */
export const codesOf = (level?: string | null) => (level ?? '').split(/[–-]/).map((s) => s.trim()).filter(Boolean);
export const toneOf = (level?: string | null) => TONES.find((t) => t.code === codesOf(level)[0]) ?? TONES[0];
export const toneByCode = (code: string) => TONES.find((t) => t.code === code);

// Topic patterns: small line drawings repeated around the booklet.
const ICONS: Record<string, string> = {
  cup: '<path d="M4 11h15v4a6 6 0 0 1-6 6h-3a6 6 0 0 1-6-6z"/><path d="M19 12.5h1.5a2.6 2.6 0 0 1 0 5.2H18"/><path d="M9.5 3.5c-1.2 1.4 1.2 2.6 0 4.2M13.5 3.5c-1.2 1.4 1.2 2.6 0 4.2"/>',
  nata: '<ellipse cx="14" cy="13" rx="10" ry="4.5"/><path d="M4 13v2.5c0 2.6 4.5 4.7 10 4.7s10-2.1 10-4.7V13"/><path d="M8 20.5l.4-2.6M12 21.2v-2.6M16 21.2v-2.6M20 20.5l-.4-2.6"/><circle cx="11.5" cy="12.4" r="1.3"/><circle cx="16.5" cy="13.6" r=".9"/>',
  fish: '<path d="M3 14c4.3-5 12-6 17.5-2L25 8.5v11L20.5 16C15 20 7.3 19 3 14z"/><circle cx="7.6" cy="13.2" r=".9"/><path d="M11.5 10.8c1.1 2 1.1 4.4 0 6.4"/>',
  tile: '<rect x="5" y="5" width="18" height="18" rx="2"/><circle cx="14" cy="14" r="4"/><path d="M14 5v5M14 18v5M5 14h5M18 14h5"/>',
  steth: '<path d="M7 4.5v6a5 5 0 0 0 10 0v-6"/><path d="M12 15.5v2.5a4.5 4.5 0 0 0 9 0v-2"/><circle cx="21" cy="14" r="2"/>',
  cross: '<path d="M11 5h6v6h6v6h-6v6h-6v-6H5v-6h6z"/>',
  house: '<path d="M4 13 14 5l10 8"/><path d="M7 11v12h14V11"/><path d="M12 23v-6h4v6"/>',
  key: '<circle cx="9" cy="14" r="4.5"/><path d="M13.5 14H25M21 14v4M24.5 14v3"/>',
};
export const PATTERNS: Record<string, { label: string; icons: [string, string] | null }> = {
  cafe: { label: 'Café', icons: ['cup', 'nata'] },
  sardines: { label: 'Sardinhas', icons: ['fish', 'tile'] },
  doctor: { label: 'Médico', icons: ['steth', 'cross'] },
  renting: { label: 'Casa', icons: ['house', 'key'] },
  calcada: { label: 'Calçada (ondas)', icons: null },
};
export const patternKey = (k?: string | null) => (k && PATTERNS[k] ? k : 'calcada');

/** CSS background-image for a pattern drawn in the level colour. */
export function patternCss(key: string, color: string) {
  const p = PATTERNS[patternKey(key)];
  const g = (icon: string, x: number, y: number, r: number) => `<g transform="translate(${x} ${y}) rotate(${r} 14 14)">${ICONS[icon]}</g>`;
  const body = p.icons
    ? g(p.icons[0], 8, 8, -8) + g(p.icons[1], 56, 54, 10)
    : '<path d="M-4 16c12-9 20 9 32 0s20 9 32 0 20 9 32 0 20 9 32 0M-4 40c12-9 20 9 32 0s20 9 32 0 20 9 32 0 20 9 32 0M-4 64c12-9 20 9 32 0s20 9 32 0 20 9 32 0 20 9 32 0M-4 88c12-9 20 9 32 0s20 9 32 0 20 9 32 0 20 9 32 0"/>';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96" fill="none" stroke="${color}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" opacity=".62">${body}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
