// Lit la page Wikipédia des records du monde et la transforme en liste de records pour l'application.
// Aucune écriture ici : ce fichier ne fait que convertir. Toute anomalie lève une erreur,
// pour que l'ancien fichier de données reste en ligne (voir build.mjs).
import * as cheerio from 'cheerio';

const MONTHS = {
  January: '01', February: '02', March: '03', April: '04', May: '05', June: '06',
  July: '07', August: '08', September: '09', October: '10', November: '11', December: '12',
};

// Pays : nom anglais utilisé par Wikipédia -> code à trois lettres.
export const COUNTRIES = {
  Australia: 'AUS', Austria: 'AUT', Brazil: 'BRA', Canada: 'CAN', China: 'CHN', 'Cayman Islands': 'CAY',
  Croatia: 'CRO', Denmark: 'DEN', France: 'FRA', Germany: 'GER', 'Great Britain': 'GBR', Hungary: 'HUN',
  Iceland: 'ISL', Italy: 'ITA', Japan: 'JPN', Lithuania: 'LTU', Netherlands: 'NED', 'New Zealand': 'NZL',
  Poland: 'POL', Romania: 'ROU', Russia: 'RUS', 'South Africa': 'RSA', 'South Korea': 'KOR', Spain: 'ESP',
  Sweden: 'SWE', Switzerland: 'SUI', Tunisia: 'TUN', Turkey: 'TUR', Estonia: 'EST', Czechia: 'CZE', 'Czech Republic': 'CZE', Slovakia: 'SVK', Slovenia: 'SLO', Portugal: 'POR', Belgium: 'BEL', Israel: 'ISR', Singapore: 'SGP', Thailand: 'THA', India: 'IND', Mexico: 'MEX', Argentina: 'ARG', Colombia: 'COL', Venezuela: 'VEN', Cuba: 'CUB', Kazakhstan: 'KAZ', Uzbekistan: 'UZB', Bulgaria: 'BUL', Latvia: 'LAT', Luxembourg: 'LUX', Moldova: 'MDA', Malta: 'MLT', Cyprus: 'CYP', 'United States': 'USA', Ukraine: 'UKR', Zimbabwe: 'ZIM',
  Belarus: 'BLR', Serbia: 'SRB', Greece: 'GRE', Norway: 'NOR', Finland: 'FIN', Ireland: 'IRL', 'Hong Kong': 'HKG',
};

const STROKES = [
  [/individual medley/i, '4 nages'],
  [/medley/i, '4 nages'],
  [/freestyle/i, 'nage libre'],
  [/backstroke/i, 'dos'],
  [/breaststroke/i, 'brasse'],
  [/butterfly/i, 'papillon'],
];

/** "100m butterfly" -> "100 m papillon" ; "4 × 100 m freestyle relay" -> "4×100 m nage libre". */
export function translateEvent(raw, mixed) {
  const text = raw.replace(/\s+/g, ' ').trim();
  const stroke = STROKES.find(([re]) => re.test(text));
  if (!stroke) throw new Error(`Épreuve inconnue : « ${text} »`);
  const relay = /(\d+)\s*[×x]\s*(\d+)\s*m/i.exec(text);
  if (relay) {
    return `${relay[1]}×${relay[2]} m ${stroke[1]}${mixed ? ' mixte' : ''}`;
  }
  const single = /(\d+)\s*m/i.exec(text);
  if (!single) throw new Error(`Distance introuvable : « ${text} »`);
  return `${single[1]} m ${stroke[1]}`;
}

export function parseDate(raw) {
  const m = /(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/.exec(raw.replace(/\s+/g, ' '));
  if (!m || !MONTHS[m[2]]) throw new Error(`Date illisible : « ${raw} »`);
  return `${m[3]}-${MONTHS[m[2]]}-${m[1].padStart(2, '0')}`;
}

export function parseTime(raw) {
  const t = raw.replace(/\s+/g, '').replace(/\[.*?\]/g, '');
  if (!/^(\d{1,2}:)?\d{1,2}[.,]\d{2}$/.test(t)) throw new Error(`Temps illisible : « ${raw} »`);
  return t.replace(',', '.');
}

function clean(s) {
  return s.replace(/\[\s*[^\]]*\]/g, '').replace(/\s+/g, ' ').trim();
}

function norm(s) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/** Cherche un nageur déjà connu de l'application (même pays, même nom de famille). */
function findSwimmerId(name, country, swimmers) {
  const last = norm(name).split(' ').filter(Boolean).pop();
  const hit = swimmers.find((s) => s.country === country && norm(s.name).split(' ').pop() === last);
  return hit?.id;
}

/** Les six premiers tableaux « wikitable » : hommes 50 m, dames 50 m, mixtes 50 m, puis les mêmes en 25 m. */
const TABLES = [
  { basin: 50, gender: 'H' }, { basin: 50, gender: 'F' }, { basin: 50, gender: 'X' },
  { basin: 25, gender: 'H' }, { basin: 25, gender: 'F' }, { basin: 25, gender: 'X' },
];

export function parseRecords(html, { year, swimmers = [] }) {
  const $ = cheerio.load(html);
  const tables = $('table.wikitable').toArray();
  if (tables.length < TABLES.length) {
    throw new Error(`Page inattendue : ${tables.length} tableaux au lieu d'au moins ${TABLES.length}.`);
  }
  const out = [];
  TABLES.forEach((spec, ti) => {
    const rows = $(tables[ti]).find('tr').toArray();
    let seen = 0;
    rows.forEach((tr) => {
      if ($(tr).children('td').length === 0) return; // ligne d'en-tête (que des <th>)
      const cells = $(tr).children('td, th').toArray();
      if (cells.length < 8) throw new Error(`Tableau ${ti + 1} : ligne à ${cells.length} colonnes (8 attendues au moins).`);
      seen += 1;
      const text = (i) => clean($(cells[i]).text());
      const date = parseDate(text(5));
      if (!date.startsWith(String(year))) return; // « Records 2026 » : seulement ceux de l'année
      const event = translateEvent(text(0), spec.gender === 'X');
      const nation = text(4);
      const country = COUNTRIES[nation];
      if (!country) throw new Error(`Pays inconnu : « ${nation} » (à ajouter dans COUNTRIES).`);
      const time = parseTime(text(1));
      const isRelay = /×|x\s*\d/i.test(text(0));
      let name = text(3);
      const rec = { id: '', date, event, name: '', country, time, basin: spec.basin, gender: spec.gender };
      if (isRelay) {
        const last = name.split(';').map((p) => clean(p.replace(/\(.*?\)/g, ''))).filter(Boolean);
        rec.name = nation === 'United States' ? 'États-Unis' : nation;
        rec.relayTeam = last.map((n) => n.split(' ').pop()).join(', ');
      } else {
        rec.name = name;
        const id = findSwimmerId(name, country, swimmers);
        if (id) rec.swimmerId = id;
      }
      out.push(rec);
    });
    if (seen === 0) throw new Error(`Tableau ${ti + 1} vide.`);
  });
  out.sort((a, b) => a.date.localeCompare(b.date) || a.event.localeCompare(b.event));
  out.forEach((r, i) => { r.id = `rm-${r.date}-${i}`; });
  return out;
}

/**
 * Ajoute « previous » (ancienne marque) à chaque record, à partir de la version d'hier :
 * - même épreuve, même bassin, même catégorie, temps différent -> l'ancien temps devient « previous » ;
 * - temps identique -> on garde le « previous » déjà connu.
 * Rien n'est inventé : sans version d'hier, aucun « previous ».
 */
export function carryPrevious(records, before = []) {
  const key = (r) => `${r.event}|${r.basin}|${r.gender}`;
  const old = new Map(before.map((r) => [key(r), r]));
  return records.map((r) => {
    const o = old.get(key(r));
    if (!o) return r;
    if (o.time !== r.time) return { ...r, previous: o.time };
    return o.previous ? { ...r, previous: o.previous } : r;
  });
}
