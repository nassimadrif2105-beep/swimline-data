// Récupère la page Wikipédia, construit docs/v1/bundle (le fichier lu par l'application)
// et refuse tout résultat suspect : dans ce cas le script échoue et l'ancien fichier reste en ligne.
import { readFile, writeFile } from 'node:fs/promises';
import { carryPrevious, parseRecords } from './parse.mjs';

const PAGE = 'List_of_world_records_in_swimming';
const WIKI_URL = `https://en.wikipedia.org/w/api.php?action=parse&page=${PAGE}&prop=text&format=json&formatversion=2&redirects=1`;
const OUT = new URL('../docs/v1/bundle', import.meta.url);

const base = JSON.parse(await readFile(new URL('../data/base.json', import.meta.url), 'utf8'));
let previous = null;
try { previous = JSON.parse(await readFile(OUT, 'utf8')); } catch { /* première fois */ }

const res = await fetch(WIKI_URL, { headers: { 'User-Agent': 'SwimLineDataBot/1.0 (projet personnel; contact: voir le dépôt GitHub)' } });
if (!res.ok) throw new Error(`Wikipédia a répondu ${res.status}.`);
const json = await res.json();
const html = json?.parse?.text;
if (typeof html !== 'string' || html.length < 5000) throw new Error('Réponse de Wikipédia vide ou trop courte.');

const today = new Date().toISOString().slice(0, 10);
const records = carryPrevious(
  parseRecords(html, { year: Number(today.slice(0, 4)), swimmers: base.swimmers }),
  previous?.records ?? [],
);

// Garde-fous.
const prevCount = previous?.records?.length ?? 0;
if (prevCount >= 5 && records.length < prevCount / 2) {
  throw new Error(`Suspect : ${records.length} records au lieu de ${prevCount}.`);
}
for (const r of records) {
  if (!r.name || !r.event || !r.time || !/^\d{4}-\d{2}-\d{2}$/.test(r.date) || r.date > today) {
    throw new Error(`Record invalide : ${JSON.stringify(r)}`);
  }
}

const bundle = {
  news: [],
  swimmers: base.swimmers,
  records,
  results: [],
  calendar: base.calendar,
  updatedAt: today,
};

const body = JSON.stringify(bundle, null, 1) + '\n';
const same = previous && JSON.stringify({ ...previous, updatedAt: '' }) === JSON.stringify({ ...bundle, updatedAt: '' });
if (same) {
  console.log('Aucun changement.');
} else {
  await writeFile(OUT, body);
  console.log(`${records.length} records écrits.`);
}
