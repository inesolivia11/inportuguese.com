// Legal pages, with Inês's business details (sent Dec 19 2026).
// A template written for a sole trader in Portugal selling digital packs and online lessons;
// Inês should have it checked by her accountant or a lawyer before launch.
const BIZ = 'Maria Inês Santos de Olívia, sole trader (NIF 245167161), Rua das Casas Velhas 14, 2640-581 Mafra, Lisboa, Portugal';
const EMAIL = '<a href="mailto:olivia@inportuguese.com">olivia@inportuguese.com</a>';
export const UPDATED = '19 December 2026';

export const legal: Record<string, { title: string; intro: string; html: string }> = {
  terms: {
    title: 'Terms of sale',
    intro: 'The rules for buying packs and booking lessons with in.portuguese.',
    html: `
<h2>1. Who you are buying from</h2>
<p>in.portuguese is run by ${BIZ}. Email: ${EMAIL}.</p>
<h2>2. What I sell</h2>
<p>Digital packs (PDF worksheets, flashcards and, for some packs, MP3 audio) and private or group online lessons. Each pack page shows what is included, the level and the price.</p>
<h2>3. Prices and payment</h2>
<p>Prices are in euros and include any VAT that applies. Packs are paid online through Stripe by card, Apple Pay, Google Pay or MB WAY. I never see or store your card details. Lessons are paid by MB WAY, PayPal, Revolut or bank transfer, as described on the <a href="/lessons/">Lessons page</a>; packages of lessons are paid upfront.</p>
<h2>4. Delivery of packs</h2>
<p>Your pack is available in your Student area as soon as Stripe confirms the payment, and I also email you. You sign in with the email you paid with; no password is needed. You can download your files again at any time while the Student area is available.</p>
<h2>5. Right of withdrawal (packs)</h2>
<p>Under Portuguese consumer law (Decreto-Lei n.º 24/2014), you normally have 14 days to withdraw from an online purchase. For digital content supplied straight away, that right ends once delivery begins, if you have agreed to this beforehand. At checkout you are asked to confirm that you want immediate access and that you understand you lose the right of withdrawal. If a file is faulty or doesn't match its description, email ${EMAIL} and I will fix it or refund you.</p>
<h2>6. Lessons</h2>
<p>You can reschedule a lesson for free up to 24 hours before it starts. Later changes or missed lessons are charged. Lesson packages are valid for the period agreed when you book. For services, you have 14 days to withdraw from the booking, unless you asked for lessons to start within that period; in that case you pay for the lessons already given.</p>
<h2>7. Personal use</h2>
<p>Packs are for your own personal study. Please don't share, resell or publish the files. All materials remain the intellectual property of in.portuguese.</p>
<h2>8. Complaints</h2>
<p>If something goes wrong, please write to me first at ${EMAIL} and I'll do my best to sort it out. You can also use the <a href="https://www.livroreclamacoes.pt/" target="_blank" rel="noopener">Livro de Reclamações Eletrónico</a>, or contact a consumer dispute resolution centre such as CNIACC (<a href="https://www.cniacc.pt" target="_blank" rel="noopener">cniacc.pt</a>).</p>
<h2>9. Law</h2>
<p>These terms are governed by Portuguese law. This does not take away any protection you have under the law of the country where you live.</p>`,
  },
  privacy: {
    title: 'Privacy',
    intro: 'What personal data I collect, why, and what you can ask me to do with it.',
    html: `
<h2>Who looks after your data</h2>
<p>${BIZ} is the data controller. For anything about your data, email ${EMAIL}.</p>
<h2>What I collect and why</h2>
<ul>
<li><b>Free PDF and weekly email:</b> your email address, to send you the PDF. If you tick the box, I also add you to my weekly email. Legal basis: your consent, which you can withdraw at any time with the unsubscribe link.</li>
<li><b>Group class waiting list:</b> your email and level, to tell you when a group opens. Legal basis: your request.</li>
<li><b>Purchases:</b> your name, email, what you bought and when, to give you access to your packs and keep accounting records. Legal basis: the contract and my legal obligations.</li>
<li><b>Student area:</b> your email, a sign-in code (stored only as a scrambled value, for 10 minutes) and a session cookie, to keep you signed in. Files I share with you are stored privately and only you can download them.</li>
</ul>
<h2>Who helps me</h2>
<p>I use a few trusted services that process data for me under data-protection agreements: Cloudflare (website hosting, database and file storage, in the EU), Stripe (payments), Resend (sign-in and order emails) and Kit (weekly email). Some of these companies are based in the United States and protect transfers with the EU Standard Contractual Clauses or the EU–US Data Privacy Framework.</p>
<h2>How long I keep it</h2>
<p>Purchase records are kept for as long as the law requires for accounting (usually 10 years in Portugal). Your Student area stays open as long as you want it. Newsletter data is kept until you unsubscribe.</p>
<h2>Your rights</h2>
<p>You can ask to see, correct, delete or move your data, or object to how I use it, by emailing ${EMAIL}. You can also complain to the Portuguese data protection authority, CNPD (<a href="https://www.cnpd.pt" target="_blank" rel="noopener">cnpd.pt</a>).</p>`,
  },
  cookies: {
    title: 'Cookies',
    intro: 'This site uses as few cookies as possible, and no advertising or tracking cookies.',
    html: `
<h2>Cookies this site uses</h2>
<ul>
<li><b>Sign-in cookie</b> (<code>__Host-ip_session</code>): keeps you signed in to your Student area for up to 30 days. It is strictly necessary, so it doesn't need consent. Signing out deletes it.</li>
<li><b>Intro animation</b>: your browser remembers, for the current tab only, that you've already seen the logo animation. Nothing is sent to me.</li>
</ul>
<h2>Payments</h2>
<p>When you pay, you are taken to Stripe's secure checkout page, which uses its own cookies to process the payment safely and prevent fraud. See <a href="https://stripe.com/cookie-settings" target="_blank" rel="noopener">Stripe's cookie policy</a>.</p>
<h2>No tracking</h2>
<p>There are no advertising, analytics or social media tracking cookies on this site. If that ever changes, I'll ask for your consent first.</p>
<h2>Questions</h2>
<p>Email ${EMAIL}.</p>`,
  },
};
