import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fixture,memoryStorage,until,root} from './helpers.test-tools.mjs';
import {SAVED_KEY,LEGACY_KEY,THEME_KEY} from '../assets/storage.mjs';
const rows=f=>[...f.document.querySelectorAll('.story')];
const firstID=f=>rows(f)[0].dataset.id;

test('save and cancel survive fresh app instances; unrelated saved records remain',async()=>{
  const storage=memoryStorage(),f=await fixture({storage}).ready();
  const id=firstID(f);f.click('.story .save');
  assert.equal(f.document.querySelector('#count').textContent,'1');
  assert.equal(f.document.querySelector('.save').getAttribute('aria-pressed'),'true');
  const g=await fixture({storage}).ready();
  assert.equal(g.document.querySelector('.save').getAttribute('aria-pressed'),'true');
  await g.app.navigateDate('2026-11-30');const old=firstID(g);g.click('.story .save');
  await g.filter('saved');
  assert.deepEqual(new Set(rows(g).map(e=>e.dataset.id)),new Set([id,old]));
  g.document.querySelector('[data-id="'+id+'"] .save').click();
  const h=await fixture({storage}).ready();await h.filter('saved');
  assert.deepEqual(rows(h).map(e=>e.dataset.id),[old]);
});
test('saved snapshots are readable after index failure, including across reloads',async()=>{
  const storage=memoryStorage(),f=await fixture({storage}).ready();
  await f.app.navigateDate('2026-11-30');f.click('.story .save');const id=firstID(f);
  const g=await fixture({storage,responses:{'data/index.json':new Error('offline')}}).ready();
  await g.filter('saved');
  assert.equal(rows(g).length,1);assert.equal(firstID(g),id);
  assert.ok(rows(g)[0].textContent.includes('本地收藏副本'));
  assert.ok(!g.document.querySelector('#feedback').hidden);
});
test('legacy ID bookmarks migrate when their historical issues are fetched',async()=>{
  const storage=memoryStorage({[LEGACY_KEY]:JSON.stringify(['test-2026-11-30-ai-1','missing-old-id'])});
  const f=await fixture({storage}).ready();await f.filter('saved');
  assert.equal(rows(f).length,1);
  assert.equal(f.document.querySelector('#count').textContent,'2');
  const persisted=JSON.parse(storage.getItem(SAVED_KEY));
  assert.equal(persisted.records[0].item.id,'test-2026-11-30-ai-1');
  assert.deepEqual(persisted.legacy_ids,['missing-old-id']);
  assert.match(f.document.querySelector('#status').textContent,/1 条旧收藏/);
});
test('blocked storage reports nonpersistent changes without breaking reading',async()=>{
  const storage={getItem(){throw Error('denied');},setItem(){throw Error('quota');}};
  const f=await fixture({storage}).ready();f.click('.story .save');
  assert.equal(f.document.querySelector('#count').textContent,'1');
  assert.match(f.document.querySelector('#storage-notice').textContent,/刷新后可能丢失/);
  await f.app.navigateDate('2026-12-08');assert.equal(rows(f).length,12);
});
test('corrupt persisted data is not overwritten at startup',async()=>{
  const raw='{broken',storage=memoryStorage({[SAVED_KEY]:raw});
  const f=await fixture({storage}).ready();
  assert.equal(storage.getItem(SAVED_KEY),raw);
  assert.match(f.document.querySelector('#storage-notice').textContent,/损坏/);
  assert.equal(rows(f).length,4);
});
test('mixed valid and invalid snapshots recover valid content without parsing HTML',async()=>{
  const storage=memoryStorage(),f=await fixture({storage}).ready();f.click('.story .save');
  const value=JSON.parse(storage.getItem(SAVED_KEY));value.records.push({category:'ai',item:{id:'bad',title:'<script>bad()</script>'}});
  storage.setItem(SAVED_KEY,JSON.stringify(value));
  const g=await fixture({storage}).ready();await g.filter('saved');
  assert.equal(rows(g).length,1);assert.match(g.document.querySelector('#storage-notice').textContent,/部分收藏记录/);
});
test('search filters visible title, text, tags and sources; clearing restores daily scope',async()=>{
  const f=await fixture().ready();
  f.search(' 洗猪 ');assert.equal(rows(f).length,1);
  f.search('模型更新观察');assert.equal(rows(f).length,1);
  f.search('测试来源');assert.equal(rows(f).length,4);
  f.search('test-2026-12-10-ai-1');assert.equal(rows(f).length,0);
  assert.match(f.document.querySelector('#empty').textContent,/没有匹配/);
  f.search('');assert.equal(rows(f).length,4);
  f.search('2026-11-30');assert.equal(rows(f).length,0);
});
test('archive and favorites search intersect with category and date scope',async()=>{
  const f=await fixture().ready();f.click('#product .save');
  await f.app.navigateDate('2026-11-30');f.click('#product .save');
  await f.app.navigateSection('product');f.search('2026-11-30');assert.equal(rows(f).length,3);
  await f.filter('saved');assert.equal(rows(f).length,1);
  assert.ok(rows(f)[0].textContent.includes('2026-11-30'));
  f.search('');assert.equal(rows(f).length,2);
  assert.equal(f.document.querySelector('#ai').hidden,true);
});
test('full reading is default on reload; theme preference survives reload',async()=>{
  const storage=memoryStorage(),f=await fixture({storage}).ready();
  f.click('#compact');assert.ok(f.document.body.classList.contains('compact'));
  assert.equal(f.document.querySelector('#compact').getAttribute('aria-pressed'),'true');
  f.click('#compact');assert.ok(!f.document.body.classList.contains('compact'));
  f.click('#compact');f.click('#theme');
  assert.equal(storage.getItem(THEME_KEY),'dark');
  const g=await fixture({storage}).ready();
  assert.ok(!g.document.body.classList.contains('compact'));
  assert.ok(g.document.body.classList.contains('dark'));
  assert.equal(g.document.querySelector('#theme').getAttribute('aria-pressed'),'true');
  g.click('#theme');assert.equal(storage.getItem(THEME_KEY),'light');
});
test('loading is announced, controls settle, network failure retries successfully',async()=>{
  let release;
  const responses={'data/index.json':()=>new Promise(resolve=>{release=resolve;})};
  const f=fixture({responses,timeout:500}),pending=f.app.start();
  assert.equal(f.document.querySelector('#main').getAttribute('aria-busy'),'true');
  assert.match(f.document.querySelector('#status').textContent,/正在读取/);
  assert.ok(f.document.querySelector('.filter').disabled);
  release({ok:false,status:503});await pending;
  assert.equal(f.document.querySelector('#main').getAttribute('aria-busy'),'false');
  assert.equal(f.document.querySelector('#retry').hidden,false);
  delete responses['data/index.json'];f.click('#retry');await until(()=>!f.app.getState().busy);
  assert.equal(rows(f).length,4);assert.equal(f.document.querySelector('#feedback').hidden,true);
});
test('timeout and invalid JSON settle without indefinite loading',async()=>{
  const timeout=await fixture({timeout:10,responses:{'data/index.json':()=>new Promise(()=>{})}}).ready();
  assert.equal(timeout.document.querySelector('#main').getAttribute('aria-busy'),'false');
  assert.match(timeout.document.querySelector('#feedback').textContent,/读取失败/);
  const invalid=await fixture({responses:{'data/index.json':()=>({ok:true,json:()=>{throw new SyntaxError('bad json');}})}}).ready();
  assert.equal(rows(invalid).length,0);assert.equal(invalid.document.querySelector('#retry').hidden,false);
});
test('empty index is distinct from network error and all-empty published issue',async()=>{
  const f=await fixture({responses:{'data/index.json':{schema_version:1,timezone:'Asia/Shanghai',issues:[]}}}).ready();
  assert.match(f.document.querySelector('#empty').textContent,/还没有已发布/);
  assert.equal(f.document.querySelector('#feedback').hidden,true);
  const g=await fixture({today:'2026-12-09T05:00:00Z'}).ready();
  assert.match(g.document.querySelector('#status').textContent,/今日已更新，暂无推荐内容/);
  assert.equal(g.document.querySelector('#empty').style.display,'none');
});
test('date failure preserves current reading and can retry only failed date',async()=>{
  const responses={'data/2026-11-30.json':new Error('offline')},f=await fixture({responses}).ready();
  await f.app.navigateDate('2026-11-30');
  assert.equal(f.app.getState().day,'2026-12-10');assert.equal(rows(f).length,4);
  delete responses['data/2026-11-30.json'];f.click('#retry');await until(()=>!f.app.getState().busy);
  assert.equal(f.app.getState().day,'2026-11-30');assert.equal(rows(f).length,9);
});
test('partial archive failure does not misreport complete search results and retries',async()=>{
  const responses={'data/2026-11-30.json':new Error('offline')},f=await fixture({responses}).ready();
  await f.app.navigateSection('product');f.search('2026-11-30');
  assert.equal(rows(f).length,0);assert.match(f.document.querySelector('#feedback').textContent,/可能不完整/);
  delete responses['data/2026-11-30.json'];f.click('#retry');await until(()=>!f.app.getState().busy);
  assert.equal(rows(f).length,3);assert.equal(f.app.getState().query,'2026-11-30');
});
test('image failure keeps article text and shows a replacement caption',async()=>{
  const f=await fixture().ready(),img=f.document.querySelector('.story img');
  img.dispatchEvent(new f.window.Event('error'));
  assert.ok(img.hidden);assert.match(f.document.querySelector('.image-failure').textContent,/继续阅读正文/);
  assert.equal(rows(f).length,4);
});
