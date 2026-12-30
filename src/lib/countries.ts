// Country list for students and reviews: ISO code, Portuguese name (unused now), English name (dashboard and site)
export const COUNTRY_LIST: [string, string, string][] = [
  ['DE', 'Alemanha', 'Germany'], ['AU', 'Austrália', 'Australia'], ['AT', 'Áustria', 'Austria'], ['BE', 'Bélgica', 'Belgium'], ['BR', 'Brasil', 'Brazil'], ['BG', 'Bulgária', 'Bulgaria'],
  ['CA', 'Canadá', 'Canada'], ['CZ', 'Chéquia', 'Czechia'], ['DK', 'Dinamarca', 'Denmark'], ['SK', 'Eslováquia', 'Slovakia'], ['ES', 'Espanha', 'Spain'],
  ['US', 'Estados Unidos', 'United States'], ['FI', 'Finlândia', 'Finland'], ['FR', 'França', 'France'], ['GH', 'Gana', 'Ghana'], ['GR', 'Grécia', 'Greece'],
  ['NL', 'Países Baixos', 'Netherlands'], ['HU', 'Hungria', 'Hungary'], ['IN', 'Índia', 'India'], ['IE', 'Irlanda', 'Ireland'], ['IS', 'Islândia', 'Iceland'],
  ['IT', 'Itália', 'Italy'], ['KZ', 'Cazaquistão', 'Kazakhstan'], ['LB', 'Líbano', 'Lebanon'], ['NO', 'Noruega', 'Norway'], ['NZ', 'Nova Zelândia', 'New Zealand'],
  ['PL', 'Polónia', 'Poland'], ['PT', 'Portugal', 'Portugal'], ['GB', 'Reino Unido', 'United Kingdom'], ['RO', 'Roménia', 'Romania'], ['RU', 'Rússia', 'Russia'],
  ['SA', 'Arábia Saudita', 'Saudi Arabia'], ['SE', 'Suécia', 'Sweden'], ['CH', 'Suíça', 'Switzerland'], ['TR', 'Turquia', 'Turkey'], ['UA', 'Ucrânia', 'Ukraine'],
  ['AE', 'Emirados Árabes Unidos', 'United Arab Emirates'], ['ZA', 'África do Sul', 'South Africa'],
].sort((a, b) => a[1].localeCompare(b[1], 'pt'));
export const countryPt = (code?: string | null) => COUNTRY_LIST.find((c) => c[0] === code)?.[1] ?? '';
export const countryEn = (code?: string | null) => COUNTRY_LIST.find((c) => c[0] === code)?.[2] ?? '';

// Short English name for the review postage stamp (Inês's design: "US", "TÜRKIYE", "POLAND").
const STAMP: Record<string, string> = { US: 'US', GB: 'UK', AE: 'UAE', TR: 'Türkiye', ZA: 'S. Africa', NZ: 'N. Zealand', SA: 'Saudi Arabia', CZ: 'Czechia' };
export const stampName = (code?: string | null) => (code ? STAMP[code] ?? countryEn(code) : '');
