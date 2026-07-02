// Smoke test: run with `node --test` (or `node test/checklist.test.mjs`).
// Extracts the <script> from index.html and checks set-number normalization,
// CSV escaping, duplicate-row aggregation, and section sorting.
import { readFileSync } from 'fs';
import assert from 'assert';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const code = html.match(/<script>([\s\S]*)<\/script>/)[1];

const store = { value: '', checked: false };
const el = new Proxy(store, { get: (t, p) => p in t ? t[p] : () => el });
const documentStub = { getElementById: () => el, querySelector: () => null, createElement: () => el, addEventListener: () => {} };
const localStorageStub = { getItem: () => null, setItem: () => {} };

const setInfo = { name: 'Test Set', year: 2020, num_parts: 7, set_img_url: '' };
const row = (part_num, color_id, quantity, is_spare = false, set_num = '123-1') => ({
  part: { part_num, name: 'Part ' + part_num, part_img_url: '' },
  color: { id: color_id, name: 'Color' + color_id },
  quantity, is_spare, set_num, element_id: null
});
const fetchStub = async url => ({
  ok: true, status: 200,
  json: async () => url.includes('/parts/')
    ? { count: 5, next: null, results: [
        row('3001', 1, 2),            // duplicate of next line -> must sum to 5
        row('3001', 1, 3),
        row('3001', 1, 1, true),      // same part, spare -> separate line
        row('3001', 2, 1),            // same part, other color -> separate line
        row('973c01', 1, 1, false, 'fig-000123') // minifig section
      ] }
    : setInfo
});

const api = new Function('document', 'localStorage', 'fetch', 'CSS', 'confirm',
  code + '; return { normalizeSetNum, csvEsc, fetchSet, sortParts };'
)(documentStub, localStorageStub, fetchStub, { escape: s => s }, () => true);

assert.equal(api.normalizeSetNum(' 75192 '), '75192-1');
assert.equal(api.normalizeSetNum('75192-2'), '75192-2');
assert.equal(api.csvEsc('a"b,c'), '"a""b,c"');
assert.equal(api.csvEsc('plain'), 'plain');

const state = await api.fetchSet('123-1', 'dummy');
assert.equal(state.parts.length, 4, 'aggregated line count');
const req = state.parts.find(p => p.part_num === '3001' && p.color_id === 1 && p.section === 'required');
assert.equal(req.qty, 5, 'duplicate rows summed');
assert.equal(state.parts.filter(p => p.section === 'spare').length, 1);
assert.equal(state.parts.filter(p => p.section === 'minifig').length, 1);
assert.equal(state.setInfo.name, 'Test Set');

store.value = 'color';
const colorSorted = api.sortParts(state.parts.filter(p => p.section === 'required'));
assert.deepEqual(colorSorted.map(p => p.color_name), ['Color1', 'Color2'], 'color sort groups by color');
store.value = 'part';
assert.deepEqual(api.sortParts(colorSorted).map(p => p.part_num), ['3001', '3001'], 'part sort');

console.log('all checks passed');
