import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,cp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
const source=new URL('../',import.meta.url);
async function sandbox(run){
 const root=await mkdtemp(join(tmpdir(),'daily-deck-update-'));
 try{
  for(const directory of ['scripts','assets'])await mkdir(join(root,directory));
  await cp(new URL('tests/fixtures/data',source),join(root,'data'),{recursive:true});
  for(const path of ['scripts/upsert-issue.mjs','scripts/update-core.mjs','assets/data.mjs'])await cp(new URL(path,source),join(root,path));
  const incoming={schema_version:1,date:'2026-12-06',updated_at:'2026-12-10T21:00:00+08:00',is_test:true,sections:{ai:[{id:'cli-test-20261206',title:'CLI 测试',summary:'明确测试数据',collected_at:'2026-12-10T21:00:00+08:00'}],product:[],creative:[{id:'cli-creative-test',title:'交互机制样本',summary:'隔离样本',collected_at:'2026-12-10T21:00:00+08:00',demo_url:'https://example.com/demo'}],business:[]}};
  await writeFile(join(root,'incoming.json'),JSON.stringify(incoming));
  const invoke=(...args)=>spawnSync(process.execPath,[join(root,'scripts/upsert-issue.mjs'),join(root,'incoming.json'),...args],{encoding:'utf8'});
  await run({root,incoming,invoke});
 }finally{await rm(root,{recursive:true,force:true});}
}
test('CLI dry-run leaves files intact, write updates the pair, and repeat is no-op',()=>sandbox(async({root,invoke})=>{
 const before=await readFile(join(root,'data/index.json'),'utf8');
 let result=invoke();assert.equal(result.status,0,result.stderr);assert.equal(await readFile(join(root,'data/index.json'),'utf8'),before);
 result=invoke('--write');assert.equal(result.status,0,result.stderr);
 const after=JSON.parse(await readFile(join(root,'data/index.json'),'utf8'));
 assert.ok(after.issues.some(entry=>entry.date==='2026-12-06'));
 assert.equal(JSON.parse(await readFile(join(root,'data/2026-12-06.json'),'utf8')).sections.ai[0].id,'cli-test-20261206');
 assert.equal(JSON.parse(await readFile(join(root,'data/2026-12-06.json'),'utf8')).sections.creative[0].id,'cli-creative-test');
 result=invoke('--write');assert.equal(result.status,0,result.stderr);assert.deepEqual(JSON.parse(result.stdout).files,[]);
}));
test('invalid CLI input never changes index or an existing historical file',()=>sandbox(async({root,incoming,invoke})=>{
 const before=await readFile(join(root,'data/index.json'),'utf8'),history=await readFile(join(root,'data/2026-11-30.json'),'utf8');
 incoming.sections.ai[0].summary=null;await writeFile(join(root,'incoming.json'),JSON.stringify(incoming));
 const result=invoke('--write');assert.notEqual(result.status,0);
 assert.equal(await readFile(join(root,'data/index.json'),'utf8'),before);
 assert.equal(await readFile(join(root,'data/2026-11-30.json'),'utf8'),history);
}));
