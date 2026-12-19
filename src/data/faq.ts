// All FAQ answers in one place: the homepage shows the first five (marked home), /faq shows all 12.
export type QA = { q: string; a: string; home?: boolean };
export const faqGroups: { title: string; items: QA[] }[] = [
  {
    title: 'Packs and downloads',
    items: [
      { home: true, q: 'Is this European or Brazilian Portuguese?', a: 'European Portuguese, the Portuguese of Portugal. Pronunciation, vocabulary and grammar follow how people speak here, not in Brazil.' },
      { home: true, q: 'How do I get my PDFs after buying?', a: 'Straight after paying, your pack appears in your <a href="/sign-in/">Student area</a>. Sign in with the email you bought with (I’ll send you a code, no password needed) and download it on any device, as often as you like.' },
      { home: true, q: 'How do I know my level?', a: 'Each pack shows its level (A1, A2, B1…). Not sure? Start with the <a href="/free/">free PDF</a> or book a free intro call and I’ll tell you where to begin.' },
      { q: 'Can I print the PDFs?', a: 'Yes. Print them as often as you like for your own study.' },
      { q: 'Can I share a pack with a friend?', a: 'Packs are for your own personal use, so please don’t share the files. If a friend would like them too, send them the link to the <a href="/classroom/">Classroom</a>. Thank you, it helps me keep making new ones.' },
    ],
  },
  {
    title: 'Payments and refunds',
    items: [
      { home: true, q: 'How can I pay?', a: 'Packs are paid securely with Stripe: card, Apple Pay, Google Pay or MB WAY. Lessons are paid by MB WAY, PayPal, Revolut or bank transfer.' },
      { q: 'Can I get a refund?', a: 'Packs are digital and you get them straight away, so at checkout you agree that delivery starts immediately, which ends the 14-day right of withdrawal. If a file doesn’t open or something is wrong with your pack, <a href="mailto:olivia@inportuguese.com">email me</a> and I’ll fix it or refund you.' },
      { q: 'Will I get an invoice?', a: 'Stripe emails you a receipt after every purchase, and there’s a Receipt link next to each pack in your Student area. Need an invoice with your tax number? <a href="mailto:olivia@inportuguese.com">Email me</a>.' },
    ],
  },
  {
    title: 'Lessons',
    items: [
      { q: 'Do I need any Portuguese to start?', a: 'Not at all. I teach complete beginners too, and I start with grammar and basic vocabulary so you feel confident forming sentences.' },
      { home: true, q: 'How do I book?', a: '<a href="https://wa.me/351936398373" target="_blank" rel="noopener">Message me</a> and we’ll find a time that suits you. Once it’s booked, I’ll send you a calendar invite with the link to join. See the classes and prices on the <a href="/lessons/">Lessons page</a>.' },
      { q: 'How do I pay for lessons?', a: 'By MB WAY, PayPal, Revolut or bank transfer. I’ll send you the details when we book. Packages are paid upfront.' },
      { q: 'What if I need to cancel?', a: 'You can reschedule for free up to 24 hours before class. Later changes or missed classes are charged.' },
    ],
  },
];
export const allFaqs = faqGroups.flatMap((g) => g.items);
export const homeFaqs = allFaqs.filter((x) => x.home);
