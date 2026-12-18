// Preview data only. In the live site these come from the database after Stripe confirms a payment
// and when Inês shares a file from her dashboard.
export const student = { name: 'Ana', email: 'ana@example.com' };
export const purchases = [
  { slug: 'starter-pack-a1', title: 'European Portuguese Starter Pack (A1)', level: 'A1', date: '12 Dec 2026', files: [{ name: 'Starter Pack A1.pdf', type: 'pdf', size: '8.4 MB' }, { name: 'Dialogues audio.zip', type: 'audio', size: '62 MB' }] },
  { slug: 'ser-e-estar-a2', title: 'Ser or Estar? (A2)', level: 'A2', date: '3 Dec 2026', files: [{ name: 'Ser e Estar.pdf', type: 'pdf', size: '3.1 MB' }] },
];
export const shared = [
  { name: 'Homework week 3 – corrected.pdf', type: 'pdf', size: '1.2 MB', date: '17 Dec 2026', isNew: true, note: 'Great work on the past tense!' },
  { name: 'Class 14 notes.pdf', type: 'pdf', size: '640 KB', date: '15 Dec 2026', isNew: true },
  { name: 'Pronunciation – ão.mp3', type: 'audio', size: '420 KB', date: '9 Dec 2026', isNew: false },
  { name: 'Class 13 recording.mp4', type: 'video', size: '310 MB', date: '8 Dec 2026', isNew: false },
];
