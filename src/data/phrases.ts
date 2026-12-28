// "Phrase of the day" for the tram window in the Student area. Each one plays the
// conversation it comes from (the same recordings as the 3D street on the home page).
export type Phrase = { pt: string; en: string; audio: string; where: string };
export const PHRASES: Phrase[] = [
  { pt: 'Queria uma bica e um pastel de nata.', en: 'I’d like an espresso and a custard tart.', audio: '/audio/na-pastelaria.m4a?v=5', where: 'Na pastelaria' },
  { pt: 'Vai sair na próxima?', en: 'Are you getting off at the next one?', audio: '/audio/no-eletrico.m4a?v=4', where: 'No elétrico' },
  { pt: 'Ó vizinha, vem aí chuva!', en: 'Hey neighbour, rain’s coming!', audio: '/audio/a-janela.m4a?v=5', where: 'À janela' },
  { pt: 'Nada! É já ali.', en: 'Not at all! It’s just over there.', audio: '/audio/na-rua.m4a?v=4', where: 'Na rua' },
  { pt: 'Deixa, esta é minha.', en: 'Leave it, this one’s on me.', audio: '/audio/na-esplanada.m4a?v=4', where: 'Na esplanada' },
  { pt: 'Tou? Sim, sim, tou quase a chegar!', en: 'Hello? Yeah, I’m almost there!', audio: '/audio/ao-telefone.m4a?v=4', where: 'Ao telefone' },
  { pt: 'Posso fazer festinhas ao cão?', en: 'Can I pet the dog?', audio: '/audio/no-passeio.m4a?v=4', where: 'No passeio' },
];
/** Same phrase for everyone on the same day (Lisbon date). */
export function phraseOfTheDay(d = new Date()) {
  const day = Math.floor((d.getTime() + 3600_000) / 86_400_000);
  return PHRASES[day % PHRASES.length];
}
