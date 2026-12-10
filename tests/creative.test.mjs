import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fixture,memoryStorage,until,root} from './helpers.test-tools.mjs';
import {CATEGORIES,validateIssue,validateCollection,rowsFor} from '../assets/data.mjs';
import {prepareUpdate} from '../scripts/update-core.mjs';
import {validSavedRow} from '../assets/storage.mjs';
const stamp='2026-12-10T12:00:00+08:00';
function item(id='creative-one'){
 return {id,title:'镭射闪卡交互（隔离测试）',summary:'仅用于自动测试，不发布为正式资讯。',collected_at:stamp,
 author:{name:'Creative Author',url:'https://example.com/author'},interaction_mechanism:'指针倾斜驱动反光',
 creative_highlights:'光泽与视角反馈',implementation:'CSS 渐变与指针坐标',replication_difficulty:'中',
 application_ideas:'收藏卡展示',demo_url:'https://example.com/demo',source_code_url:'https://example.com/code',
 image:{src:'assets/pig.svg',alt:'隔离测试复用插画',caption:'本地测试素材'}};
}
function day(date='2026-12-10',creative=[item()]){
 return {schema_version:1,date,updated_at:stamp,is_test:false,sections:{ai:[],product:[],creative,business:[]}};
}
function manifest(days){return {schema_version:1,timezone:'Asia/Shanghai',issues:days.map(d=>({date:d.date,updated_at:d.updated_at,is_test:d.is_test}))};}
async function creativeFixture(){
 const days=[day(),day('2026-12-09',[{id:'creative-old',title:'旧日期手势实验',summary:'本地样本',collected_at:stamp}])];
 const responses={'data/index.json':manifest(days),...Object.fromEntries(days.map(d=>['data/'+d.date+'.json',d]))};
 return {days,responses};
}
test('four category order is shared by page and configuration',async()=>{
 assert.deepEqual(Object.keys(CATEGORIES),['ai','product','creative','business']);
 const f=await fixture(await creativeFixture()).ready();
 assert.deepEqual([...f.document.querySelectorAll('.section')].map(s=>s.id),Object.keys(CATEGORIES));
});
test('legacy three-column records normalize without mutation or forced rewrites',async()=>{
 const old=JSON.parse(await readFile(new URL('tests/fixtures/data/2026-12-10.json',root)));
 const before=structuredClone(old),normalized=validateIssue(old);
 assert.deepEqual(normalized.sections.creative,[]);assert.deepEqual(old,before);
 assert.equal(rowsFor([old],'creative').length,0);
 assert.deepEqual(prepareUpdate(manifest([old]),[old],old).files,[]);
 assert.equal(validSavedRow({date:old.date,is_test:true,category:'ai',item:old.sections.ai[0]}),true);
});
test('creative accepts and renders zero to five records with optional fields absent',async()=>{
 for(let count=0;count<=5;count++){
  const d=day('2026-12-10',Array.from({length:count},(_,i)=>({id:'minimal-'+i,title:'最小记录 '+i,summary:'摘要',collected_at:stamp})));
  assert.equal(validateIssue(d).sections.creative.length,count);
  const f=await fixture({responses:{'data/index.json':manifest([d]),['data/'+d.date+'.json']:d}}).ready();
  assert.equal(f.document.querySelectorAll('#creative .story').length,count);
  assert.ok(!f.document.querySelector('#creative').textContent.includes('undefined'));
 }
 const invalid=day();invalid.sections.creative=null;assert.throws(()=>validateIssue(invalid));
 const overflow=day('2026-12-10',Array.from({length:6},(_,i)=>({...item(),id:'overflow-'+i})));
 assert.throws(()=>validateIssue(overflow),/0—5/);
});
test('four full columns allow twenty records, reject a twenty-first',()=>{
 const d=day();
 for(const category of Object.keys(CATEGORIES))d.sections[category]=Array.from({length:5},(_,i)=>({id:category+'-'+i,title:'标题',summary:'摘要',collected_at:stamp}));
 assert.equal(Object.values(validateIssue(d).sections).flat().length,20);
 d.sections.creative.push({id:'twenty-first',title:'标题',summary:'摘要',collected_at:stamp});
 assert.throws(()=>validateIssue(d));
});
test('full creative content, image, author, demo and code links render without collapse',async()=>{
 const f=await fixture(await creativeFixture()).ready(),article=f.document.querySelector('#creative .story');
 assert.ok(article);assert.equal(article.querySelector('details'),null);
 for(const content of ['Creative Author','指针倾斜驱动反光','光泽与视角反馈','CSS 渐变与指针坐标','收藏卡展示'])assert.ok(article.textContent.includes(content));
 assert.ok(article.querySelector('img'));
 assert.ok([...article.querySelectorAll('a')].some(a=>a.href==='https://example.com/demo'));
 assert.ok([...article.querySelectorAll('a')].some(a=>a.href==='https://example.com/code'));
});
test('creative title opens cross-date archive and returns to selected daily issue',async()=>{
 const f=await fixture(await creativeFixture()).ready();
 f.click('.section-link[data-page="creative"]');await until(()=>!f.app.getState().busy);
 assert.equal(f.document.querySelectorAll('#creative .story').length,2);
 for(const key of ['ai','product','business'])assert.ok(f.document.querySelector('#'+key).hidden);
 assert.equal(f.document.querySelector('.archive-heading').textContent,'创意交互');
 f.click('#back');assert.equal(f.document.querySelectorAll('#creative .story').length,1);
});
test('creative bookmarks persist, work across dates, and combine with author/mechanism search',async()=>{
 const {responses}=await creativeFixture(),storage=memoryStorage(),f=await fixture({responses,storage}).ready();
 f.click('#creative .save');await f.app.navigateDate('2026-12-09');f.click('#creative .save');
 const g=await fixture({responses,storage}).ready();await g.app.navigateSection('creative');await g.filter('saved');
 assert.equal(g.document.querySelectorAll('.story').length,2);
 for(const q of ['Creative Author','指针倾斜','CSS 渐变']){g.search(q);assert.equal(g.document.querySelectorAll('.story').length,1);}
 g.search('');g.document.querySelector('[data-id="creative-old"] .save').click();
 const h=await fixture({responses,storage}).ready();await h.filter('saved');
 assert.equal(h.document.querySelectorAll('.story').length,1);assert.equal(h.document.querySelector('.story').dataset.id,'creative-one');
 h.click('#compact');assert.ok(h.document.body.classList.contains('compact'));
 h.click('#compact');assert.ok(!h.document.body.classList.contains('compact'));
 h.click('#theme');assert.ok(h.document.body.classList.contains('dark'));
});
test('creative author and links reject executable URLs while author text stays literal',()=>{
 for(const key of ['demo_url','source_code_url']){
  const d=day();d.sections.creative[0][key]='javascript:alert(1)';assert.throws(()=>validateIssue(d));
 }
 const d=day();d.sections.creative[0].author.url='data:text/html,bad';assert.throws(()=>validateIssue(d));
});
test('creative merges into legacy days, canonical demo/code URL dedup preserves IDs',()=>{
 const old=day();delete old.sections.creative;
 let incoming=day();incoming.updated_at='2026-12-10T13:00:00+08:00';
 const first=prepareUpdate(manifest([old]),[old],incoming);
 assert.equal(first.issue.sections.creative.length,1);assert.equal(first.files.length,2);
 incoming=day();incoming.updated_at='2026-12-10T14:00:00+08:00';
 incoming.sections.creative[0].id='different-id';incoming.sections.creative[0].demo_url+='?utm_source=feed#preview';
 const second=prepareUpdate(first.index,first.issues,incoming);
 assert.equal(second.issue.sections.creative.length,1);assert.equal(second.issue.sections.creative[0].id,'creative-one');
 assert.deepEqual(prepareUpdate(second.index,second.issues,incoming).files,[]);
 const codeOld=day();delete codeOld.sections.creative[0].demo_url;
 const codeNew=structuredClone(codeOld);codeNew.updated_at='2026-12-10T13:00:00+08:00';codeNew.sections.creative[0].id='new-code-id';
 assert.equal(prepareUpdate(manifest([codeOld]),[codeOld],codeNew).issue.sections.creative[0].id,'creative-one');
});
test('creative cross-date ID conflict and post-merge overflow do not alter originals',()=>{
 const old=day('2026-12-09'),base=day();base.sections.creative[0].id='other-id';base.sections.creative[0].demo_url='https://example.com/other';
 const before=structuredClone([old,base]),incoming=day();incoming.updated_at='2026-12-10T13:00:00+08:00';
 assert.throws(()=>prepareUpdate(manifest([old,base]),[old,base],incoming),/跨日期重复/);
 assert.deepEqual([old,base],before);
 const full=day('2026-12-10',Array.from({length:5},(_,i)=>({id:'full-'+i,title:'内容 '+i,summary:'摘要',collected_at:stamp})));
 assert.throws(()=>prepareUpdate(manifest([full]),[full],incoming),/0—5/);
});
test('production validation rejects test issues even when shape is valid',()=>{
 const d=day();d.is_test=true;
 assert.doesNotThrow(()=>validateCollection(manifest([d]),[d]));
 assert.throws(()=>validateCollection(manifest([d]),[d],{allowTest:false}),/禁止测试日报/);
 assert.doesNotThrow(()=>validateCollection(manifest([day()]),[day()],{allowTest:false}));
});
