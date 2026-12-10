import {isDeepStrictEqual} from 'node:util';
import {CATEGORIES, validateIndex, validateIssue, validateCollection} from '../assets/data.mjs';
export function canonicalURL(value) {
  if(!value)return null;
  const url=new URL(value);url.hash='';
  for(const key of [...url.searchParams.keys()])if(/^utm_/i.test(key)||/^(fbclid|gclid)$/i.test(key))url.searchParams.delete(key);
  url.searchParams.sort();
  return url.href.replace(/\/$/,'');
}
function identity(item,category) {
  const url = item.original_url || (category === 'creative' && (item.demo_url || item.source_code_url));
  return url ? 'url:'+canonicalURL(url) : 'title:'+item.title.trim().replace(/\s+/g,' ').toLocaleLowerCase();
}
export function mergeIssue(existing,incoming) {
  incoming=validateIssue(incoming);
  if(!existing)return structuredClone(incoming);
  existing=validateIssue(existing);
  if(existing.date!==incoming.date)throw new Error('只能合并同一天的日报');
  if(existing.is_test!==incoming.is_test)throw new Error('不能将测试日报与正式日报自动混合；需明确替换测试资料');
  if(Date.parse(incoming.updated_at)<Date.parse(existing.updated_at))throw new Error('更新时间不能倒退');
  if(isDeepStrictEqual(existing,incoming))return structuredClone(existing);
  const result={...structuredClone(existing),...structuredClone(incoming),sections:{}};
  for(const category of Object.keys(CATEGORIES)){
    const items=structuredClone(existing.sections[category]);
    for(const item of incoming.sections[category]){
      const byID=items.findIndex(old=>old.id===item.id);
      const byContent=items.findIndex(old=>identity(old,category)===identity(item,category));
      if(byID!==-1&&byContent!==-1&&byID!==byContent)throw new Error('ID 与原文指向不同的已有资讯');
      const position=byID!==-1?byID:byContent;
      if(position===-1)items.push(structuredClone(item));
      else items[position]={...items[position],...structuredClone(item),id:items[position].id};
    }
    result.sections[category]=items;
  }
  validateIssue(result);
  if(result.updated_at===existing.updated_at&&!isDeepStrictEqual(result,existing))throw new Error('内容变化时必须递增 updated_at');
  return result;
}
export function prepareUpdate(index,issues,incoming,{replaceTest=false}={}) {
  const manifest=validateCollection(index,issues);
  incoming=validateIssue(incoming);
  const rawOld=issues.find(issue=>issue.date===incoming.date);
  const old=rawOld?validateIssue(rawOld):undefined;
  if(replaceTest&&!(old?.is_test===true&&incoming.is_test===false))throw new Error('显式替换只允许将当日测试日报改为正式日报');
  const merged=replaceTest?structuredClone(incoming):mergeIssue(old,incoming);
  const nextIssues=issues.filter(issue=>issue.date!==merged.date).concat(merged);
  const nextIndex=validateIndex({...manifest,issues:manifest.issues.filter(entry=>entry.date!==merged.date).concat({
    date:merged.date,updated_at:merged.updated_at,is_test:merged.is_test
  })});
  validateCollection(nextIndex,nextIssues);
  const encode=value=>JSON.stringify(value,null,2)+'\n';
  const files=[];
  if(!isDeepStrictEqual(old,merged))files.push({path:'data/'+merged.date+'.json',content:encode(merged)});
  if(!isDeepStrictEqual(manifest,nextIndex))files.push({path:'data/index.json',content:encode(nextIndex)});
  return {index:nextIndex,issues:nextIssues,issue:merged,files};
}
