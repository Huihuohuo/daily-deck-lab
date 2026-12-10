import {readFile} from 'node:fs/promises';
import {parseHTML} from 'linkedom';
import {createDailyDeck} from '../assets/app.mjs';
export const root=new URL('../',import.meta.url);
const html=await readFile(new URL('index.html',root),'utf8');
export function memoryStorage(initial={}) {
  const values=new Map(Object.entries(initial));
  return {values,getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};
}
export async function until(predicate) {
  const deadline=Date.now()+1500;
  while(!predicate()){if(Date.now()>deadline)throw Error('Wait condition timed out');await new Promise(r=>setTimeout(r,2));}
}
export function fixture({storage=memoryStorage(),responses={},timeout=200,today='2026-12-10T05:00:00Z'}={}) {
  const {document,window}=parseHTML(html),requests=[];
  window.scrollTo=()=>{};
  Object.defineProperty(window,'localStorage',{value:storage,configurable:true});
  const fetch=async(url,options)=>{
    const path=url.replace(/^\.\//,'').split('?')[0];requests.push(path);
    if(Object.hasOwn(responses,path)){
      const override=responses[path];
      if(typeof override==='function')return override(url,options);
      if(override instanceof Error)throw override;
      return {ok:true,json:async()=>structuredClone(override)};
    }
    return {ok:true,json:async()=>JSON.parse(await readFile(new URL('tests/fixtures/'+path,root),'utf8'))};
  };
  const app=createDailyDeck({document,window,fetch,now:()=>new Date(today),requestTimeoutMs:timeout});
  const click=selector=>document.querySelector(selector).click();
  const search=value=>{const input=document.querySelector('#search');input.value=value;input.dispatchEvent(new window.Event('input'));};
  return {app,document,window,storage,responses,requests,click,search,async ready(){await app.start();return this;},
    async filter(mode){click('.filter[data-filter="'+mode+'"]');await until(()=>!app.getState().busy);}};
}
