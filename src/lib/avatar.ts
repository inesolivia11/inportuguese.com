// The five avatar colours from Inês's "Profile pictures" design. The same person always gets the same colour.
export const PALETTE = [
  { name: 'Yellow', bg: '#f7e89c', fg: '#1a4734' },
  { name: 'Sage tint', bg: '#d8e2c3', fg: '#1a4734' },
  { name: 'Sage', bg: '#6d874b', fg: '#fff6d6' },
  { name: 'Azulejo', bg: '#3a5683', fg: '#fff6d6' },
  { name: 'Green', bg: '#1a4734', fg: '#f7e89c' },
];
export function avatarColour(id: number) {
  let h = 0;
  for (const ch of String(id)) h = (h * 31 + ch.codePointAt(0)!) >>> 0;
  return PALETTE[h % PALETTE.length];
}
