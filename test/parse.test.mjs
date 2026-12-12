import assert from 'node:assert/strict';
import { carryPrevious, parseRecords, translateEvent, parseDate, parseTime } from '../scripts/parse.mjs';

assert.equal(translateEvent('100m butterfly', false), '100 m papillon');
assert.equal(translateEvent('200 m individual medley', false), '200 m 4 nages');
assert.equal(translateEvent('4 × 100 m freestyle relay', true), '4×100 m nage libre mixte');
assert.equal(translateEvent('4 × 100 m medley relay', false), '4×100 m 4 nages');
assert.equal(parseDate('20 March 2026'), '2026-03-20');
assert.equal(parseTime('1:42.00'), '1:42.00');
assert.throws(() => parseDate('soon'));
assert.throws(() => translateEvent('100m jumping', false));

const head = '<tr><th>Event</th><th>Time</th><th></th><th>Name</th><th>Nationality</th><th>Date</th><th>Meet</th><th>Location</th><th>Ref</th></tr>';
const row = (e, t, n, c, d) => `<tr><td>${e}</td><td>${t}</td><td></td><td>${n}</td><td>${c}</td><td>${d}</td><td>Meet</td><td>Place</td><td></td></tr>`;
const table = (rows) => `<table class="wikitable">${head}${rows.join('')}</table>`;
const html = [
  table([row('50m freestyle', '20.88', 'Cameron McEvoy', 'Australia', '20 March 2026'), row('100m freestyle', '46.40', 'Pan Zhanle', 'China', '31 July 2024')]),
  table([row('50m freestyle', '23.19', 'Kate Douglass', 'United States', '15 August 2026')]),
  table([row('4 × 100 m freestyle relay', '3:18.48', 'Jack Alexy (46.91); Patrick Sammon (46.70); Kate Douglass (52.43); Torri Huske (52.44);', 'United States', '2 August 2025')]),
  table([row('200m individual medley', '1:46.98', 'Léon Marchand', 'France', '1 December 2026')]),
  table([row('50m freestyle', '22.83', 'Gretchen Walsh', 'United States', '15 December 2024')]),
  table([row('4 × 50 m freestyle relay', '1:27.26', 'A (20.97); B (20.51);', 'Italy', '4 December 2025')]),
].join('');
const swimmers = [{ id: 'marchand', name: 'Léon Marchand', country: 'FRA' }, { id: 'mcevoy', name: 'Cam McEvoy', country: 'AUS' }];
const recs = parseRecords(html, { year: 2026, swimmers });
assert.equal(recs.length, 3);
assert.deepEqual(recs.map((r) => r.event), ['50 m nage libre', '50 m nage libre', '200 m 4 nages']);
assert.equal(recs[0].swimmerId, 'mcevoy');
assert.equal(recs[2].swimmerId, 'marchand');
assert.equal(recs[2].basin, 25);
assert.throws(() => parseRecords('<table class="wikitable"></table>', { year: 2026 }), /Page inattendue/);
assert.throws(() => parseRecords(html.replace('Australia', 'Atlantis'), { year: 2026 }), /Pays inconnu/);
console.log('Tous les tests passent.');

// Cas : nom de l'épreuve dans une cellule <th>, vieux record d'un pays inconnu (ignoré), pays inconnu en 2026 (refusé).
const thRow = (e, t, n, c, d) => `<tr><th scope="row">${e}</th><td>${t}</td><td></td><td>${n}</td><td>${c}</td><td>${d}</td><td>M</td><td>P</td><td></td></tr>`;
const html2 = [
  table([thRow('50m freestyle', '20.88', 'Cameron McEvoy', 'Australia', '20 March 2026'), thRow('100m freestyle', '47.00', 'Someone', 'Atlantis', '1 January 2019')]),
  table([row('50m freestyle', '23.19', 'Kate Douglass', 'United States', '15 August 2026')]),
  table([row('4 × 100 m freestyle relay', '3:18.48', 'A (1);', 'United States', '2 August 2025')]),
  table([row('200m individual medley', '1:46.98', 'Léon Marchand', 'France', '1 December 2026')]),
  table([row('50m freestyle', '22.83', 'Gretchen Walsh', 'United States', '15 December 2024')]),
  table([row('4 × 50 m freestyle relay', '1:27.26', 'A (1);', 'Italy', '4 December 2025')]),
].join('');
assert.equal(parseRecords(html2, { year: 2026, swimmers }).length, 3);
assert.throws(() => parseRecords(html2.replace('Australia', 'Atlantis'), { year: 2026 }), /Pays inconnu/);
console.log('Cas supplémentaires : OK.');

// carryPrevious : ancienne marque déduite de la version de la veille.
{
  const b1 = [{ event: '100 m dos', basin: 25, gender: 'H', time: '48.00' }];
  const n1 = [{ event: '100 m dos', basin: 25, gender: 'H', time: '47.50' }];
  assert.equal(carryPrevious(n1, b1)[0].previous, '48.00');
  const b2 = [{ event: '100 m dos', basin: 25, gender: 'H', time: '47.50', previous: '48.00' }];
  assert.equal(carryPrevious(n1, b2)[0].previous, '48.00');
  assert.equal(carryPrevious(n1, [])[0].previous, undefined);
  console.log('carryPrevious : OK.');
}
