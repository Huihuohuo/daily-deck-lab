import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {prepareUpdate,mergeIssue} from '../scripts/update-core.mjs';
const index=JSON.parse(await readFile(new URL('./fixtures/data/index.json',import.meta.url)));
const issues=await Promise.all(index.issues.map(async entry=>JSON.parse(await readFile(new URL('./fixtures/data/'+entry.date+'.json',import.meta.url)))));
const clone=value=>structuredClone(value);
function incoming(){const day=clone(issues[0]);day.updated_at='2026-12-10T20:30:00+08:00';day.sections.product=[];day.sections.business=[];return day;}
test('new date publishes index and daily file without changing any other history',()=>{
 const day=clone(issues[0]);day.date='2026-12-11';day.updated_at='2026-12-11T12:00:00+08:00';
 for(const items of Object.values(day.sections))for(const item of items)item.id='new-'+item.id;
 const result=prepareUpdate(index,issues,day);
 assert.equal(result.index.issues[0].date,'2026-12-11');assert.equal(result.files.length,2);
 for(const old of issues)assert.deepEqual(result.issues.find(day=>day.date===old.date),old);
 assert.equal(index.issues.length,8);
});
test('repeat same update is idempotent and omitted items are retained',()=>{
 const day=incoming(),first=prepareUpdate(index,issues,day),second=prepareUpdate(first.index,first.issues,day);
 assert.equal(first.issue.sections.product.length,2);assert.equal(first.issue.sections.business.length,1);
 assert.equal(second.files.length,0);
});
test('same ID updates fields and preserves optional fields absent from incoming',()=>{
 const day=incoming();delete day.sections.ai[0].impact;day.sections.ai[0].summary='修订摘要';
 const result=prepareUpdate(index,issues,day);assert.equal(result.issue.sections.ai.length,1);
 assert.equal(result.issue.sections.ai[0].impact,issues[0].sections.ai[0].impact);
 assert.equal(result.issue.sections.ai[0].summary,'修订摘要');
});
test('same canonical article URL with new ID keeps the original stable ID',()=>{
 const old=clone(issues[0]);old.sections.ai[0].original_url='https://example.com/news?x=1&utm_source=feed';
 const day=incoming();day.sections.ai[0].id='replacement-id';
 day.sections.ai[0].original_url='https://example.com/news?utm_campaign=test&x=1#anchor';
 const result=mergeIssue(old,day);assert.equal(result.sections.ai.length,1);
 assert.equal(result.sections.ai[0].id,old.sections.ai[0].id);
});
test('duplicate normalized title without original URL merges',()=>{
 const old=clone(issues[0]);delete old.sections.ai[0].original_url;
 const day=incoming();delete day.sections.ai[0].original_url;day.sections.ai[0].id='same-title-new-id';
 day.sections.ai[0].title='  '+old.sections.ai[0].title+'  ';
 assert.equal(mergeIssue(old,day).sections.ai.length,1);
});
test('overflow, duplicate cross-date ID, malformed input and stale revision are rejected atomically',()=>{
 const before=JSON.stringify({index,issues}),overflow=clone(issues[2]);overflow.updated_at='2026-12-08T21:00:00+08:00';
 overflow.sections.product=[];overflow.sections.business=[];
 overflow.sections.ai=[{id:'sixth-ai',title:'第六条',summary:'不得挤掉已有内容',collected_at:overflow.updated_at}];
 assert.throws(()=>prepareUpdate(index,issues,overflow),/0—5/);
 const duplicate=incoming();duplicate.sections.ai[0].id=issues[2].sections.ai[0].id;
 duplicate.sections.ai[0].original_url='https://different.example/news';
 assert.throws(()=>prepareUpdate(index,issues,duplicate),/跨日期重复/);
 const broken=incoming();broken.sections.ai[0].summary=null;assert.throws(()=>prepareUpdate(index,issues,broken));
 const stale=incoming();stale.updated_at='2026-12-10T01:00:00+08:00';assert.throws(()=>prepareUpdate(index,issues,stale),/倒退/);
 assert.equal(JSON.stringify({index,issues}),before);
});
test('content change requires advancing revision; test/production cannot silently mix',()=>{
 const day=incoming();day.updated_at=issues[0].updated_at;day.sections.ai[0].summary='未递增版本';
 assert.throws(()=>prepareUpdate(index,issues,day),/递增/);
 day.updated_at='2026-12-10T21:00:00+08:00';day.is_test=false;
 assert.throws(()=>prepareUpdate(index,issues,day),/混合/);
});
test('explicit first production replacement only replaces the same-day test report',()=>{
 const day=incoming();day.is_test=false;
 const result=prepareUpdate(index,issues,day,{replaceTest:true});
 assert.equal(result.issue.sections.product.length,0);assert.equal(result.issue.is_test,false);
 for(const old of issues.slice(1))assert.deepEqual(result.issues.find(issue=>issue.date===old.date),old);
 assert.throws(()=>prepareUpdate(index,issues,incoming(),{replaceTest:true}),/只允许/);
});
