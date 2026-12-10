import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {parseHTML} from 'linkedom';
import {createDailyDeck} from '../assets/app.mjs';
import {renderStory} from '../assets/view.mjs';
const root = new URL('../', import.meta.url);
const html = await readFile(new URL('index.html', root), 'utf8');
async function setup({fail = [], today = '2026-12-10T05:00:00Z', delay = {}} = {}) {
  const {document, window} = parseHTML(html), requests = [];
  window.scrollTo = () => {};
  Object.defineProperty(window, 'localStorage', {value:{getItem:()=>null,setItem(){}}, configurable:true});
  const app = createDailyDeck({document, window, now:()=>new Date(today), fetch:async (url, options) => {
    const path = url.replace(/^\.\//, '').split('?')[0]; requests.push({path, options});
    if (delay[path]) await new Promise(resolve => setTimeout(resolve, delay[path]));
    if (fail.includes(path)) return {ok:false,status:404};
    return {ok:true,json:async()=>JSON.parse(await readFile(new URL('tests/fixtures/' + path, root), 'utf8'))};
  }});
  await app.start(); return {app,document,requests};
}
test('startup defaults to newest issue and retains accepted masthead and full copy', async () => {
  const {app,document,requests} = await setup();
  assert.equal(app.getState().day, '2026-12-10');
  assert.equal(document.querySelectorAll('.story').length, 4);
  assert.ok(document.querySelector('.full-copy').textContent.includes('实际影响'));
  assert.equal(document.querySelector('.story details'), null);
  assert.ok(!document.body.classList.contains('compact'));
  assert.equal(document.querySelectorAll('.month').length, 2);
  assert.equal(document.querySelectorAll('button[data-day]').length, 8);
  assert.ok(document.querySelector('.from-gpt').textContent.includes('火火'));
  assert.equal(document.querySelectorAll('.mast-art svg').length, 6);
  assert.equal(requests.length, 2);
  assert.ok(requests.every(r => r.options.cache === 'no-store'));
});
test('switch to empty published issue: distinguish no recommendation from not published', async () => {
  const {app,document} = await setup();
  await app.navigateDate('2026-12-09');
  assert.equal(document.querySelectorAll('.story').length, 0);
  assert.equal(document.querySelectorAll('.section .demo-note').length, 3);
  assert.ok(document.querySelector('#status').textContent.includes('2026-12-09'));
  assert.ok(document.querySelector('#ai').textContent.includes('本期已更新'));
});
test('today missing still shows newest available issue with date and timestamp', async () => {
  const {document} = await setup({today:'2026-12-11T05:00:00Z'});
  assert.match(document.querySelector('#status').textContent, /今日尚未更新.*2026-12-10.*12:08/);
});
test('section title click opens cross-date archive; back preserves chosen date', async () => {
  const {app,document} = await setup();
  await app.navigateDate('2026-11-30');
  await app.navigateSection('product');
  assert.equal(document.querySelector('#ai').hidden, true);
  assert.equal(document.querySelector('#business').hidden, true);
  assert.equal(document.querySelector('.mast').hidden, true);
  assert.equal(document.querySelectorAll('#product .story').length, 17);
  assert.ok(document.querySelector('#product').textContent.includes('2026-11-28'));
  document.querySelector('#back').click();
  assert.equal(app.getState().day, '2026-11-30');
  assert.equal(document.querySelector('.mast').hidden, false);
  assert.equal(document.querySelectorAll('#product .story').length, 3);
});
test('date button event and category button event are wired', async () => {
  const {app,document} = await setup();
  document.querySelector('[data-day="2026-12-08"]').click();
  await new Promise(resolve => setTimeout(resolve, 20));
  assert.equal(app.getState().day, '2026-12-08');
  document.querySelector('.section-link[data-page="business"]').click();
  await new Promise(resolve => setTimeout(resolve, 40));
  assert.equal(document.querySelectorAll('#business .story').length, 16);
  assert.equal(document.querySelector('.archive-heading').textContent, '商业机会');
});
test('all shipped optional field combinations and local image references render', async () => {
  const {app,document} = await setup();
  for (const date of app.getState().index.issues.map(entry=>entry.date)) {
    await app.navigateDate(date);
    const issue=app.getState().issues.get(date);
    for (const category of ['ai','product','business']) assert.equal(document.querySelectorAll('#'+category+' .story').length, issue.sections[category].length);
    for (const image of document.querySelectorAll('.story img')) {
      assert.ok(image.alt);
      await readFile(new URL(image.getAttribute('src'),root));
    }
    assert.ok(!document.querySelector('main').textContent.includes('undefined'));
  }
});
test('JSON text is never parsed as article HTML; missing optional fields produce no labels', () => {
  const {document} = parseHTML('<html><body></body></html>');
  const article = renderStory(document, {date:'2026-12-10',is_test:true,item:{id:'injection', title:'<img src=x onerror=alert(1)>',summary:'<script>bad()</script>',collected_at:'2026-12-10T12:00:00+08:00'}}, 'ai');
  assert.equal(article.querySelector('script'), null); assert.equal(article.querySelector('img'), null);
  assert.equal(article.querySelector('.full-copy').textContent, '');
  assert.ok(article.textContent.includes('<script>bad()</script>'));
  assert.ok(!article.textContent.includes('信息来源：'));
  assert.equal(article.querySelector('.save').getAttribute('aria-pressed'), 'false');
  assert.ok(article.querySelector('.save-fire'));
});
test('latest unreadable issue falls back without removing valid history', async () => {
  const {app,document} = await setup({fail:['data/2026-12-10.json']});
  assert.equal(app.getState().day, '2026-12-09');
  assert.ok(document.querySelector('#status').textContent.includes('2026-12-09'));
  await app.navigateSection('ai');
  assert.ok(document.querySelectorAll('#ai .story').length > 0);
  assert.match(document.querySelector('#status').textContent, /部分日期读取失败/);
});
test('rapid date changes keep the last clicked date', async () => {
  const {app} = await setup({delay:{'data/2026-12-08.json':40}});
  await Promise.all([app.navigateDate('2026-12-08'),app.navigateDate('2026-11-30')]);
  assert.equal(app.getState().day, '2026-11-30');
});
test('today published with no recommendations is not reported as awaiting update', async () => {
  const {app,document} = await setup({today:'2026-12-09T05:00:00Z'});
  assert.equal(app.getState().day,'2026-12-09');
  assert.equal(document.querySelectorAll('.story').length,0);
  assert.match(document.querySelector('#status').textContent,/今日已更新/);
  assert.ok(!document.querySelector('#status').textContent.includes('今日尚未更新'));
});
