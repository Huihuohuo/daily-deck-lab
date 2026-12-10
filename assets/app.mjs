import {CATEGORIES, beijingDate, formatTimestamp, groupMonths, issueURL, rowsFor, matchesQuery, validateIndex, validateIssue} from './data.mjs';
import {node, renderStory} from './view.mjs';
import {restoreSaved, persistSaved, THEME_KEY} from './storage.mjs';

export function createDailyDeck({document: doc, window: win, fetch: fetcher, now = () => new Date(), requestTimeoutMs = 12000}) {
  const $ = selector => doc.querySelector(selector), $$ = selector => [...doc.querySelectorAll(selector)];
  let storage;
  try { storage = win.localStorage; } catch { storage = {getItem(){throw Error();},setItem(){throw Error();}}; }
  const saved = restoreSaved(storage);
  const state = {index:null, issues:new Map(), day:null, page:'all', mode:'all', query:'', failures:new Set(),
    initializing:false, busy:false, loadingMessage:'', notice:'', retry:null, storageWarning:saved.warning};
  const inFlight = new Map();
  let navigation = 0;
  const letter = node(doc, 'div', 'letter'); letter.hidden = true; $('.mast').after(letter);
  const heading = node(doc, 'h1', 'archive-heading'); heading.hidden = true; $('.datebar').after(heading);
  const feedback = node(doc, 'div', 'feedback'); feedback.id = 'feedback'; feedback.setAttribute('role','status'); feedback.hidden = true;
  const feedbackText = node(doc, 'span');
  const retry = node(doc, 'button', 'tool', '重试'); retry.type = 'button'; retry.id = 'retry';
  retry.addEventListener('click', () => state.retry?.());
  feedback.append(feedbackText,retry); $('.datebar').after(feedback);
  const storageNote = node(doc, 'p', 'storage-note'); storageNote.id='storage-notice'; storageNote.setAttribute('role','status'); feedback.after(storageNote);
  const emptyText = node(doc, 'span');
  for (const child of [...$('#empty').childNodes]) if (child.nodeType === 3) child.remove();
  $('#empty').append(emptyText);
  try { doc.body.classList.toggle('dark', storage.getItem(THEME_KEY) === 'dark'); } catch {}
  syncTheme();
  function syncTheme() {
    const dark = doc.body.classList.contains('dark');
    $('#theme').textContent = dark ? '浅色' : '深色'; $('#theme').setAttribute('aria-pressed',String(dark));
  }
  function setBusy(value, message = '') {
    state.busy=value; state.loadingMessage=message;
    $('#main').setAttribute('aria-busy',String(value));
    $$('.filter,.section-link,[data-day]').forEach(button=>{button.disabled=state.initializing;});
    render();
  }
  function notice(message='', action=null) { state.notice=message; state.retry=action; }
  function saveStorage() { state.storageWarning=persistSaved(storage,saved.records,saved.legacy); }
  async function json(url) {
    const controller = new AbortController();
    let timer;
    try {
      return await Promise.race([
        (async () => {
          const response=await fetcher(url,{cache:'no-store',signal:controller.signal});
          if (!response.ok) throw new Error('HTTP '+response.status);
          return response.json();
        })(),
        new Promise((_,reject) => { timer=setTimeout(() => { controller.abort(); reject(new Error('读取超时')); },requestTimeoutMs); })
      ]);
    } finally { clearTimeout(timer); }
  }
  function reconcileSaved(issue) {
    let changed=false;
    for (const category of Object.keys(CATEGORIES)) for (const item of issue.sections[category]) {
      if (saved.legacy.delete(item.id)) {
        saved.records.set(item.id,{date:issue.date,is_test:issue.is_test,category,item}); changed=true;
      }
    }
    if (changed) saveStorage();
  }
  async function loadIssue(entry) {
    const cached=state.issues.get(entry.date);
    if (cached?.updated_at===entry.updated_at && cached.is_test===entry.is_test) return cached;
    if (inFlight.has(entry.date)) return inFlight.get(entry.date);
    const promise=(async () => {
      const issue=validateIssue(await json(issueURL(entry)),entry);
      const existing=new Set([...state.issues.values()].filter(day=>day.date!==issue.date).flatMap(day=>Object.values(day.sections).flatMap(items=>items.map(item=>item.id))));
      for (const items of Object.values(issue.sections)) for (const item of items) if (existing.has(item.id)) throw new Error('跨日期重复 ID');
      state.issues.set(entry.date,issue); state.failures.delete(entry.date); reconcileSaved(issue); return issue;
    })();
    inFlight.set(entry.date,promise);
    try { return await promise; } catch(error) { state.failures.add(entry.date); throw error; }
    finally { inFlight.delete(entry.date); }
  }
  const publishedEntries = () => (state.index?.issues || []).filter(entry=>entry.date<=beijingDate(now()));
  async function loadArchive() {
    const entries=publishedEntries(); let next=0;
    await Promise.all(Array.from({length:Math.min(4,entries.length)},async () => {
      while(next<entries.length) { try { await loadIssue(entries[next++]); } catch {} }
    }));
  }
  function makeDates() {
    $('#dates').replaceChildren();
    for (const [month,entries] of groupMonths(publishedEntries())) {
      const details=node(doc,'details','month'); details.open=true;
      details.append(node(doc,'summary','',month.slice(0,4)+'年'+Number(month.slice(5))+'月'));
      for (const entry of entries) {
        const button=node(doc,'button','',Number(entry.date.slice(5,7))+'月'+Number(entry.date.slice(8))+'日');
        button.type='button'; button.dataset.day=entry.date;
        button.addEventListener('click',()=>navigateDate(entry.date)); details.append(button);
      }
      $('#dates').append(details);
    }
  }
  function statusText(issue) {
    if (state.mode==='saved') return '跨日期收藏 · 保存在当前浏览器' + (saved.legacy.size ? ' · '+saved.legacy.size+' 条旧收藏尚未找到原文' : '');
    const today=beijingDate(now()), entries=publishedEntries(), publishedToday=entries.some(entry=>entry.date===today);
    const prefix=issue?.is_test || state.page!=='all' && entries.length && entries.every(entry=>entry.is_test) ? '测试数据 · ' : '';
    if (state.page!=='all') return prefix+CATEGORIES[state.page]+' · 跨日期浏览'+(state.failures.size?' · 部分日期读取失败':'');
    if (!issue) return '暂无可用日报';
    const todayIssue=state.issues.get(today);
    const emptyToday=todayIssue && Object.values(todayIssue.sections).every(items=>items.length===0);
    const todayState=state.failures.has(today)?'今日日报读取失败':publishedToday?(todayIssue?(emptyToday?'今日已更新，暂无推荐内容':'今日已更新'):'今日已发布（尚未读取）'):'今日尚未更新';
    return prefix+todayState+' · 日报 '+issue.date+(entries.find(entry=>state.issues.has(entry.date))?.date===issue.date?'（最新可用）':'')+' · 实际更新 '+formatTimestamp(issue.updated_at);
  }
  function savedRows(category) {
    const live = new Map(rowsFor([...state.issues.values()],category).map(row=>[row.item.id,row]));
    return [...saved.records.values()].filter(row=>row.category===category)
      .map(row=>live.get(row.item.id) || {...row,snapshot:true})
      .filter(row=>matchesQuery(row,state.query)).sort((a,b)=>b.date.localeCompare(a.date));
  }
  function render() {
    const issue=state.issues.get(state.day);
    $('#back').hidden=state.page==='all'; $('.mast').hidden=state.page!=='all';
    heading.hidden=state.page==='all'; heading.textContent=state.page==='all'?'':CATEGORIES[state.page];
    letter.hidden=state.page!=='all'||state.mode==='saved'||!issue?.letter; letter.textContent=issue?.letter||'';
    $('.meta').firstElementChild.textContent=issue?.is_test?'测试日报 / 非真实资讯':'DAILY DECK / 每日来信';
    $('.meta').lastElementChild.textContent=state.mode==='saved'?'我的收藏':issue?.date.replaceAll('-','.')||'暂无日报';
    $('#status').textContent=state.busy?state.loadingMessage:statusText(issue);
    doc.title=(state.mode==='saved'?'收藏':state.page==='all'?state.day||'暂无日报':CATEGORIES[state.page])+' · Daily Deck';
    feedback.hidden=!state.notice; feedbackText.textContent=state.notice; retry.hidden=!state.retry; retry.disabled=state.busy;
    storageNote.textContent=state.storageWarning; storageNote.hidden=!state.storageWarning;
    $$('[data-day]').forEach(button => {
      const active=state.page==='all'&&state.mode!=='saved'&&button.dataset.day===state.day;
      button.classList.toggle('active',active); if(active)button.setAttribute('aria-current','date');else button.removeAttribute('aria-current');
    });
    let count=0;
    const savedIds=new Set([...saved.records.keys(),...saved.legacy]);
    for (const category of Object.keys(CATEGORIES)) {
      const section=$('#'+category), entries=section.querySelector('.entries');
      section.hidden=state.page!=='all'&&state.page!==category; entries.replaceChildren();
      if(section.hidden)continue;
      const rows=state.mode==='saved'?savedRows(category):rowsFor([...state.issues.values()],category,{date:state.page==='all'?state.day:null,query:state.query});
      for(const row of rows)entries.append(renderStory(doc,row,category,{saved:savedIds,onSave(id){
        if(savedIds.has(id)){saved.records.delete(id);saved.legacy.delete(id);}
        else saved.records.set(id,{date:row.date,is_test:row.is_test,category,item:row.item});
        saveStorage();render();
      }}));
      section.querySelector('.total').textContent=rows.length+' 条';count+=rows.length;
      if(!rows.length)entries.append(node(doc,'p','demo-note',state.query?'没有匹配的内容，试试其他关键词。':state.mode==='saved'?'本栏目暂无收藏。':state.page==='all'?issue?'本期已更新，本栏目暂无推荐内容。':'尚无可用日报。':'已读取的历史日报中暂无此类推荐。'));
    }
    $('#count').textContent=savedIds.size; $('.filter[data-filter="all"]').textContent='全部';
    $$('.filter').forEach(button=>{button.classList.toggle('active',button.dataset.filter===state.mode);button.setAttribute('aria-pressed',String(button.dataset.filter===state.mode));});
    const scope=state.mode==='saved'?'搜索收藏内容…':state.page==='all'?'搜索本期内容…':'搜索本栏目全部日期…';
    $('#search').placeholder=scope;$('#search').setAttribute('aria-label',scope.replace('…',''));
    const showEmpty=!count && (state.mode==='saved'||state.query||!issue);
    $('#empty').style.display=showEmpty?'block':'none';
    emptyText.textContent=state.busy?'正在读取，请稍候…':state.query?'没有匹配内容，请更换关键词或清空搜索。':state.mode==='saved'?saved.legacy.size?'旧收藏原文暂不可用，可稍后重试。':'还没有收藏，点击资讯右上角的粉色火苗即可收藏。':state.notice?'暂时无法读取日报，可点击“重试”。':'还没有已发布的日报，请稍后再来。';
    return count;
  }
  function scroll(){win.scrollTo?.(0,0);}
  async function navigateDate(date) {
    if(state.initializing)return;
    const entry=publishedEntries().find(entry=>entry.date===date);if(!entry)return;
    const token=++navigation;notice();setBusy(true,'正在读取 '+date+'…');
    try{
      await loadIssue(entry);if(token!==navigation)return;
      state.day=date;state.page='all';state.mode='all';state.query='';$('#search').value='';scroll();
    }catch{if(token===navigation)notice(date+' 读取失败，保留当前可用内容。',()=>navigateDate(date));}
    finally{if(token===navigation)setBusy(false);}
  }
  function archiveWarning() {
    if(!state.index)notice('日报索引读取失败，当前仅展示本地收藏副本。',start);
    else if(state.failures.size)notice('部分历史日报读取失败，当前结果可能不完整；已加载内容可继续阅读。',()=>browseArchive());
    else if(saved.legacy.size&&state.mode==='saved')notice('部分旧收藏尚未找到原文；不会自动删除这些收藏记录。',()=>browseArchive());
  }
  async function browseArchive() {
    const token=++navigation;notice();setBusy(true,state.mode==='saved'?'正在读取跨日期收藏…':'正在读取跨日期'+CATEGORIES[state.page]+'…');
    await loadArchive();
    if(token===navigation){archiveWarning();setBusy(false);}
  }
  async function navigateSection(category){
    if(state.initializing||!state.index||!Object.hasOwn(CATEGORIES,category))return;
    state.page=category;state.mode='all';state.query='';$('#search').value='';scroll();await browseArchive();
  }
  async function start(){
    state.initializing=true;
    const token=++navigation;notice();setBusy(true,'正在读取日报索引…');
    try{
      const index=validateIndex(await json('./data/index.json?_='+Date.now()));
      if(token!==navigation)return;
      state.index=index;makeDates();
      let found=false;
      for(const entry of publishedEntries()){
        try{await loadIssue(entry);if(token!==navigation)return;state.day=entry.date;found=true;break;}catch{}
      }
      if(!found&&publishedEntries().length)notice('日报读取失败，'+(state.day?'保留此前已读取的内容。':'暂无可用内容。'),start);
      else if(state.failures.size)notice('最新日报读取失败，正在展示此前可用日报。',start);
    }catch{
      if(token===navigation)notice('日报索引读取失败，'+(state.day?'保留当前可用内容。':'请检查网络后重试。'),start);
    }finally{state.initializing=false;if(token===navigation)setBusy(false);}
  }
  $$('.section-link').forEach(button=>button.addEventListener('click',()=>navigateSection(button.dataset.page)));
  $('#back').addEventListener('click',()=>{++navigation;notice();state.page='all';setBusy(false);scroll();});
  $('#search').addEventListener('input',()=>{state.query=$('#search').value;render();});
  $$('.filter').forEach(button=>button.addEventListener('click',async()=>{
    if(state.initializing)return;
    state.mode=button.dataset.filter;notice();
    if(state.mode==='saved'){await browseArchive();}
    else{++navigation;setBusy(false);}
  }));
  $('#compact').addEventListener('click',event=>{
    const active=doc.body.classList.toggle('compact');
    event.currentTarget.textContent=active?'完整阅读':'精简阅读';event.currentTarget.setAttribute('aria-pressed',String(active));
  });
  $('#theme').addEventListener('click',()=>{
    doc.body.classList.toggle('dark');syncTheme();
    try{storage.setItem(THEME_KEY,doc.body.classList.contains('dark')?'dark':'light');}
    catch{state.storageWarning='主题已切换，但浏览器无法保存本次偏好。';render();}
  });
  doc.addEventListener('visibilitychange',()=>{if(doc.visibilityState==='visible')render();});
  return {start,navigateDate,navigateSection,getState:()=>state};
}
if(typeof document!=='undefined'&&typeof window!=='undefined'){
  createDailyDeck({document,window,fetch:window.fetch.bind(window)}).start();
}
