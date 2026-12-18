// Sample packs (from the design) until Inês sends her 3 real packs.
// Inês will add and edit packs herself from the dashboard.
export type Pack = { slug: string; level: string; short: string; title: string; kind: string; pages: number; audio: boolean; free?: boolean; blurb: string; inside: string[]; price: string; cover: string };
export const packs: Pack[] = [
  { slug: 'starter-pack-a1', level: 'A1', short: 'Starter Pack', title: 'European Portuguese Starter Pack (A1)', kind: 'PDF pack', pages: 48, audio: true, blurb: 'Your first steps in the Portuguese of Portugal, with lessons, worksheets and flashcards.', inside: ['Greetings, numbers, days and the verbs you need first', 'Worksheets with an answer key', 'Flashcards for the first 200 words', 'Audio for every dialogue'], price: '€29', cover: 'bg-green-900' },
  { slug: 'ser-e-estar-a2', level: 'A2', short: 'Ser e Estar', title: 'Ser or Estar? (A2)', kind: 'Topic pack', pages: 22, audio: true, blurb: '40 examples with audio, exercises and an answer key.', inside: ['When to use ser, when to use estar', '40 real examples with audio', 'Exercises + answer key'], price: '€12', cover: 'bg-leaf-500' },
  { slug: 'cafe-conversations-b1', level: 'B1', short: 'Café Talk', title: 'Café Conversations (B1)', kind: 'PDF pack', pages: 36, audio: false, blurb: 'Real dialogues you hear at the café, with the expressions people actually use.', inside: ['12 dialogues from everyday Lisbon', 'The expressions behind each one', 'Speaking prompts to practise out loud'], price: '€19', cover: 'bg-sage-600' },
];
const ORDER = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
// Filter chips show only the levels that have packs, so there is never an empty filter.
export const levels = ORDER.filter((l) => packs.some((p) => p.level === l));

// Cover colour by level (Classroom, product page and Student area use the same rule).
export const coverFor = (level?: string | null) =>
  level === 'A2' ? 'bg-leaf-500' : level === 'B1' || level === 'B2' ? 'bg-sage-600' : 'bg-green-900';

// Light covers need dark text
export const coverText = (cover: string) => (cover === 'bg-leaf-500' ? 'text-green-900' : 'text-yellow-300');
