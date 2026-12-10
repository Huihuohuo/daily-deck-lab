import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {CATEGORIES, beijingDate, validateIndex, validateIssue, validateCollection, rowsFor, groupMonths, safeURL} from '../assets/data.mjs';
const read = async path => JSON.parse(await readFile(new URL('./fixtures/' + path, import.meta.url)));
const index = await read('data/index.json');
const issues = await Promise.all(index.issues.map(entry => read('data/' + entry.date + '.json')));
const copy = value => structuredClone(value);

test('all shipped data conforms to the index and unique IDs', () => {
  assert.equal(validateCollection(index, issues).issues.length, 8);
});
test('all categories cover every count from zero to five', () => {
  for (const category of Object.keys(CATEGORIES).filter(category => category !== 'creative')) assert.deepEqual(
    [...new Set(issues.map(day => day.sections[category].length))].sort(), [0, 1, 2, 3, 4, 5]);
});
test('date grouping distinguishes months and sorts newest first', () => {
  assert.deepEqual([...groupMonths(index.issues).keys()], ['2026-12', '2026-11']);
  assert.equal(validateIndex({...index, issues: [...index.issues].reverse()}).issues[0].date, '2026-12-10');
});
test('Beijing date crosses midnight independently of browser timezone', () => {
  assert.equal(beijingDate(new Date('2026-12-09T16:00:00Z')), '2026-12-10');
  assert.equal(beijingDate(new Date('2026-12-09T15:59:59Z')), '2026-12-09');
});
test('minimum required record renders without optional metadata', () => {
  const day = copy(issues[0]); day.sections.ai = [{id:'minimal', title:'标题', summary:'摘要', collected_at:day.updated_at}];
  assert.doesNotThrow(() => validateIssue(day));
});
test('reject over-limit, missing columns, bad timestamps and impossible dates', () => {
  const day = copy(issues[0]); day.sections.ai = Array(6).fill(day.sections.ai[0]);
  assert.throws(() => validateIssue(day), /0—5/);
  const missing = copy(issues[0]); delete missing.sections.business; assert.throws(() => validateIssue(missing));
  const wrong = copy(index); wrong.issues[0].date = '2026-02-30'; assert.throws(() => validateIndex(wrong));
  const stamp = copy(issues[0]); stamp.updated_at = '2026-12-10'; assert.throws(() => validateIssue(stamp));
});
test('reject duplicate dates, cross-date IDs and index revision mismatch', () => {
  const duplicate = copy(index); duplicate.issues.push(duplicate.issues[0]); assert.throws(() => validateIndex(duplicate));
  const days = copy(issues); days[2].sections.ai[0].id = days[0].sections.ai[0].id;
  assert.throws(() => validateCollection(index, days), /跨日期重复/);
  assert.throws(() => validateIssue(issues[0], {...index.issues[0], updated_at:'2026-12-10T13:00:00+08:00'}), /不一致/);
});
test('category archive includes old dates while daily view stays on chosen date', () => {
  const daily = rowsFor(issues, 'ai', {date:'2026-12-10'});
  assert.equal(daily.length, 1);
  const archive = rowsFor(issues, 'ai');
  assert.equal(archive.length, 16);
  assert.ok(archive.some(row => row.date === '2026-11-27'));
  assert.ok(archive.every(row => !row.item.core_features));
});
test('source links and images reject executable URLs and traversal', () => {
  for (const value of ['javascript:alert(1)', 'data:image/svg+xml,<svg/>', '//example.com', 'http://example.com', 'https://user:password@example.com']) assert.equal(safeURL(value), null);
  assert.equal(safeURL('assets/../secret.svg', {image:true}), null);
  assert.equal(safeURL('assets/pig.svg', {image:true}), './assets/pig.svg');
});
