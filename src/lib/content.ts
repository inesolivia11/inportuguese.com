// Texts and photos Inês can change in her dashboard. Anything she hasn't changed uses the default below.
import { E } from './server';

export type FieldType = 'text' | 'textarea' | 'image' | 'pdf' | 'url';
export type Field = { key: string; label: string; help?: string; type: FieldType; def: string };
export type Group = { id: string; title: string; page?: string; fields: Field[] };

const WA = 'https://wa.me/351936398373';
export const GROUPS: Group[] = [
  { id: 'geral', title: 'General', fields: [
    { key: 'site.booking_url', label: 'Link to book the free intro call', type: 'url', def: WA, help: 'The "Book a free intro call" button opens this link (Calendly, Cal.com, Google Calendar or WhatsApp).' },
    { key: 'site.prices_pdf', label: 'Prices and terms PDF', type: 'pdf', def: '/docs/prices.pdf' },
    { key: 'site.followers', label: 'Followers (short text)', type: 'text', def: '75K+' },
    { key: 'site.review_count', label: 'Number of reviews', type: 'text', def: '38' },
  ] },
  { id: 'inicio', title: 'Homepage', page: '/', fields: [
    { key: 'home.title', label: 'Main title', type: 'text', def: 'Português **do dia a dia.**', help: 'Use **like this** for the bold part.' },
    { key: 'home.en', label: 'English line under the title', type: 'text', def: 'Everyday Portuguese, the way Portugal speaks it.' },
    { key: 'home.lede', label: 'Intro text', type: 'textarea', def: 'Not textbook Portuguese. What people actually say at the café, on the tram and from the window next door. Learn it with courses, audio and flashcards made by Inês.' },
    { key: 'home.why_title', label: 'Why: title', type: 'text', def: 'Why in.portuguese' },
    { key: 'home.why_1', label: 'Why: point 1', type: 'textarea', def: 'Real European Portuguese|The words people actually use in Lisbon and Porto, not textbook Brazilian or old-fashioned phrases.' , help: 'Title|text' },
    { key: 'home.why_2', label: 'Why: point 2', type: 'textarea', def: 'Made by a native teacher|Every pack, recording and lesson is written and voiced by me, Inês.', help: 'Title|text' },
    { key: 'home.why_3', label: 'Why: point 3', type: 'textarea', def: 'Learn a little every day|Short lessons, audio and flashcards that fit around your life.', help: 'Title|text' },
    { key: 'home.ig_image', label: 'Instagram post: image', type: 'image', def: '/img/9533.webp', help: 'The post image shown in the "Why in.portuguese" section.' },
    { key: 'home.ig_caption', label: 'Instagram post: caption', type: 'textarea', def: 'Em Lisboa, um café é uma bica ☕️ What do you call it where you live?' },
    { key: 'home.ig_link', label: 'Instagram post: link', type: 'url', def: 'https://www.instagram.com/in.portuguese/' },
    { key: 'home.lessons_title', label: 'Lessons: title', type: 'text', def: 'Prefer to learn one-to-one?' },
    { key: 'home.lessons_text', label: 'Lessons: text', type: 'textarea', def: 'Online lessons built around your goal: moving to Portugal, talking with family, or finally following what people say on the street.' },
    { key: 'home.lessons_photo', label: 'Lessons: photo', type: 'image', def: '/img/9651.webp' },
  ] },
  { id: 'aulas', title: 'Lessons', page: '/lessons/', fields: [
    { key: 'lessons.title', label: 'Title', type: 'text', def: 'Learn one-to-one with Inês' },
    { key: 'lessons.intro', label: 'Intro text', type: 'textarea', def: 'Online lessons built around your goal: moving to Portugal, talking with family, or finally following what people say on the street.' },
    { key: 'lessons.photo', label: 'Photo', type: 'image', def: '/img/9651.webp' },
  ] },
  { id: 'pdf', title: 'Free PDF', page: '/free/', fields: [
    { key: 'free.title', label: 'Title', type: 'text', def: 'European Portuguese Resources' },
    { key: 'free.intro', label: 'Intro text', type: 'textarea', def: '19 pages of podcasts, music, TV, YouTube, apps, books and the CAPLE exams: everything you need to learn the Portuguese spoken in Portugal. Free when you join my weekly email.' },
    { key: 'free.cover', label: 'PDF cover', type: 'image', def: '/img/free-pdf-cover.png' },
    { key: 'free.pdf', label: 'PDF file (sent by email)', type: 'pdf', def: '/downloads/european-portuguese-resources-k7q2.pdf' },
  ] },
  { id: 'sobre', title: 'About me', page: '/about/', fields: [
    { key: 'about.title', label: 'Title', type: 'text', def: 'Senta-te, vamos conversar.' },
    { key: 'about.subtitle', label: 'Subtitle', type: 'text', def: "Sit down, let's talk. Here's my story, the way I'd tell it over a coffee." },
    { key: 'about.story1', label: 'My story (part 1)', type: 'textarea', help: 'An empty line = new paragraph. **bold** and ==word== (highlight with a note).', def: `I grew up in Portugal, more specifically in Lisbon (yes, I'm an ==alfacinha== eheh) surrounded by the language, the culture, and all the little things that make this country feel like home. I never really thought about how special my language was. It was simply part of everyday life.

**Until I moved abroad.**

In 2019, I moved to Warsaw, Poland, to study Medicine. Suddenly, I was thousands of kilometres away from home, surrounded by different languages, cultures, and ways of communicating. And, as you can probably imagine, I started missing Portugal. A lot.

I missed the food, the people, the little expressions that don't quite translate, and especially the sound of European Portuguese.` },
    { key: 'about.story2', label: 'My story (part 2)', type: 'textarea', def: `But something unexpected happened. Some of my university colleagues were hoping to move to Portugal and pursue their medical careers there. They wanted to learn Portuguese, understand how we communicate, and eventually feel confident working with Portuguese patients.

**So I started helping them.**

What began as informal lessons with friends and fellow medical students quickly sparked something bigger. I discovered how much I enjoyed sharing my language and helping others connect with Portugal.

I decided to take that passion a step further and completed a training course in teaching Portuguese as a foreign language through **Instituto Camões**. That was the turning point: I went from casually helping friends to teaching Portuguese professionally and building something of my own.

In 2019, what had started as a little idea gradually became an online teaching project. No big business plan, no fancy studio, just a Portuguese medical student abroad who wanted to share her language with the world.

Along the way, I discovered that teaching a language is about so much more than grammar and vocabulary. It's about culture, connection, confidence, and all the little details you won't necessarily find in a textbook.

Like ==desenrascar==, our very Portuguese talent for figuring things out. Or ==pois==, a tiny word that can mean a surprising number of things depending on the conversation.

After graduating in Medicine, I continued growing what had started as a little project between friends. Today, more than 75,000 people follow me on Instagram and TikTok, and I'm lucky enough to help people from all over the world discover European Portuguese.

My approach? Real Portuguese, the kind you hear at the supermarket, around the dinner table, at the doctor's office, or chatting with your Portuguese friends. Less memorising endless grammar rules, more understanding how people actually speak.

Whether you're moving to Portugal, planning to build a life here, hoping to communicate with your Portuguese family, or simply in love with our language, I'd love to help you along the way.

After all, I know what it's like to miss a language so much that you end up building a little community around it.

==Aos poucos==, we'll get there.` },
    { key: 'about.glosses', label: 'Notes for the highlighted words', type: 'textarea', help: 'One per line, like this: word: explanation', def: `alfacinha: a nickname for people born in Lisbon (literally “little lettuce”).
desenrascar: our very Portuguese talent for figuring things out with whatever you have.
pois: a tiny word that can mean a surprising number of things.
aos poucos: little by little.
beijinhos: little kisses: how friends sign off in Portugal, in texts and emails too.` },
    { key: 'about.photo1', label: 'Photo next to the story', type: 'image', def: '/img/poland.webp' },
    { key: 'about.photo2', label: 'Photo 2', type: 'image', def: '/img/9696.webp' },
    { key: 'about.photo3', label: 'Photo 3', type: 'image', def: '/img/9465.webp' },
  ] },
  { id: 'links', title: 'Links page', page: '/links/', fields: [
    { key: 'links.photo', label: 'Round photo', type: 'image', def: '/img/9415.webp' },
  ] },
];
export const FIELDS = Object.fromEntries(GROUPS.flatMap((g) => g.fields).map((f) => [f.key, f]));

export async function getContent(prefixes: string[] = []): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const f of Object.values(FIELDS)) if (!prefixes.length || prefixes.some((p) => f.key.startsWith(p))) out[f.key] = f.def;
  const rows = (await E.DB.prepare('SELECT key, value FROM content').all<{ key: string; value: string }>()).results;
  for (const r of rows) if (r.key in out) out[r.key] = r.value;
  return out;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
/** Inline formatting: **bold** and ==highlight== (with a note number when glosses are given) */
export function inline(text: string, glossWords: string[] = []) {
  return esc(text)
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/==(.+?)==/g, (_m, w) => { const n = glossWords.indexOf(w.toLowerCase()) + 1; return `<mark>${w}</mark>${n ? `<sup>${n}</sup>` : ''}`; });
}
/** Paragraphs from blank lines */
export const paragraphs = (text: string, glossWords: string[] = []) =>
  text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).map((p) => `<p>${inline(p, glossWords).replace(/\n/g, '<br>')}</p>`).join('');
export const glosses = (text: string) => text.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => { const i = l.indexOf(':'); return i > 0 ? [l.slice(0, i).trim(), l.slice(i + 1).trim()] : [l, '']; });
