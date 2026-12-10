import {CATEGORIES, beijingDate, formatTimestamp, groupMonths, issueURL, rowsFor, validateIndex, validateIssue} from './data.mjs';
import {node, renderStory} from './view.mjs';

export function createDailyDeck({document: doc, window: win, fetch: fetcher, now = () => new Date()}) {
  const $ = selector => doc.querySelector(selector), $$ = selector => [...doc.querySelectorAll(selector)];
  const state = {index: null, issues: new Map(), day: null, page: 'all', mode: 'all', query: '', failures: new Set()};
  const inFlight = new Map();
  let navigation = 0, saved = new Set();
  try {
    const values = JSON.parse(win.localStorage.getItem('daily-deck-v1-saved') || '[]');
    if (Array.isArray(values)) saved = new Set(values.filter(v => typeof v === 'string'));
  } catch {}
  const letter = node(doc, 'div', 'letter'); letter.hidden = true;
  $('.mast').after(letter);
  const heading = node(doc, 'h1', 'archive-heading'); heading.hidden = true;
  $('.datebar').after(heading);
  function setBusy(value, message) {
    $('#main').setAttribute('aria-busy', String(value));
    if (message) $('#status').textContent = message;
  }
  async function json(url) {
    const response = await fetcher(url, {cache: 'no-store'});
    if (!response.ok) throw new Error('HTTP ' + response.status);
    return response.json();
  }
  async function loadIssue(entry) {
    if (state.issues.has(entry.date)) return state.issues.get(entry.date);
    if (inFlight.has(entry.date)) return inFlight.get(entry.date);
    const promise = (async () => {
      const issue = validateIssue(await json(issueURL(entry)), entry);
      const existing = new Set([...state.issues.values()].flatMap(day => Object.values(day.sections).flatMap(items => items.map(item => item.id))));
      for (const items of Object.values(issue.sections)) for (const item of items) {
        if (existing.has(item.id)) throw new Error('跨日期重复 ID：' + item.id);
      }
      state.issues.set(entry.date, issue); state.failures.delete(entry.date); return issue;
    })();
    inFlight.set(entry.date, promise);
    try { return await promise; }
    catch (error) { state.failures.add(entry.date); throw error; }
    finally { inFlight.delete(entry.date); }
  }
  async function loadArchive() {
    const entries = state.index.issues.filter(entry => entry.date <= beijingDate(now()));
    let next = 0;
    await Promise.all(Array.from({length: Math.min(4, entries.length)}, async () => {
      while (next < entries.length) {
        const entry = entries[next++];
        try { await loadIssue(entry); } catch {}
      }
    }));
  }
  function makeDates() {
    $('#dates').replaceChildren();
    for (const [month, entries] of groupMonths(state.index.issues)) {
      const details = node(doc, 'details', 'month'); details.open = true;
      details.append(node(doc, 'summary', '', month.slice(0, 4) + '年' + Number(month.slice(5)) + '月'));
      for (const entry of entries) {
        const button = node(doc, 'button', '', Number(entry.date.slice(5, 7)) + '月' + Number(entry.date.slice(8)) + '日');
        button.type = 'button'; button.dataset.day = entry.date;
        button.addEventListener('click', () => navigateDate(entry.date)); details.append(button);
      }
      $('#dates').append(details);
    }
  }
  function statusText(issue) {
    const today = beijingDate(now());
    const publishedToday = state.index.issues.some(entry => entry.date === today);
    const latest = state.index.issues.find(entry => state.issues.has(entry.date));
    const prefix = issue?.is_test || state.page !== 'all' && state.index.issues.every(entry => entry.is_test) ? '测试数据 · ' : '';
    if (state.page !== 'all') return prefix + CATEGORIES[state.page] + ' · 跨日期浏览' + (state.failures.size ? ' · 部分日期读取失败' : '');
    if (!issue) return '暂无可用日报';
    const todayState = state.failures.has(today) ? '今日日报读取失败' : publishedToday ? (state.issues.has(today) ? '今日已更新' : '今日已发布（尚未读取）') : '今日尚未更新';
    return prefix + todayState + ' · 日报 ' + issue.date + (latest?.date === issue.date ? '（最新可用）' : '') + ' · 实际更新 ' + formatTimestamp(issue.updated_at);
  }
  function render() {
    if (!state.index) return 0;
    const issue = state.issues.get(state.day);
    $('#back').hidden = state.page === 'all';
    $('.mast').hidden = state.page !== 'all';
    heading.hidden = state.page === 'all';
    heading.textContent = state.page === 'all' ? '' : CATEGORIES[state.page];
    letter.hidden = state.page !== 'all' || !issue?.letter;
    letter.textContent = issue?.letter || '';
    $('.meta').firstElementChild.textContent = issue?.is_test ? '测试日报 / 非真实资讯' : 'DAILY DECK / 每日来信';
    $('.meta').lastElementChild.textContent = issue?.date.replaceAll('-', '.') || '暂无日报';
    $('#status').textContent = statusText(issue);
    doc.title = (state.page === 'all' ? state.day || '暂无日报' : CATEGORIES[state.page]) + ' · Daily Deck';
    $$('[data-day]').forEach(button => {
      const current = state.page === 'all' && button.dataset.day === state.day;
      button.classList.toggle('active', current);
      if (current) button.setAttribute('aria-current', 'date'); else button.removeAttribute('aria-current');
    });
    let count = 0;
    for (const category of Object.keys(CATEGORIES)) {
      const section = $('#' + category), entries = section.querySelector('.entries');
      section.hidden = state.page !== 'all' && state.page !== category;
      entries.replaceChildren();
      if (section.hidden) continue;
      const allDates = state.page !== 'all' || state.mode === 'saved';
      const rows = rowsFor([...state.issues.values()], category, {date: allDates ? null : state.day, saved: state.mode === 'saved' ? saved : null, query: state.query});
      for (const row of rows) entries.append(renderStory(doc, row, category, {saved, onSave(id) {
        saved.has(id) ? saved.delete(id) : saved.add(id);
        try { win.localStorage.setItem('daily-deck-v1-saved', JSON.stringify([...saved])); } catch {}
        render();
      }}));
      section.querySelector('.total').textContent = rows.length + ' 条'; count += rows.length;
      if (!rows.length) entries.append(node(doc, 'p', 'demo-note', state.query || state.mode === 'saved' ? '暂无匹配内容' :
        state.page === 'all' ? issue ? '本期已更新，本栏目暂无推荐内容。' : '尚无可用日报。' : '已读取的历史日报中暂无此类推荐。'));
    }
    $('#count').textContent = saved.size;
    $('.filter[data-filter="all"]').textContent = '全部';
    $$('.filter').forEach(button => {
      button.classList.toggle('active', button.dataset.filter === state.mode);
      button.setAttribute('aria-pressed', String(button.dataset.filter === state.mode));
    });
    $('#search').placeholder = state.page === 'all' && state.mode !== 'saved' ? '搜索本期内容…' : '搜索跨日期内容…';
    $('#search').setAttribute('aria-label', $('#search').placeholder.replace('…', ''));
    $('#empty').style.display = 'none';
    return count;
  }
  function scroll() { if (typeof win.scrollTo === 'function') win.scrollTo(0, 0); }
  async function navigateDate(date) {
    const entry = state.index?.issues.find(entry => entry.date === date); if (!entry) return;
    const token = ++navigation;
    setBusy(true, '正在读取 ' + date + '…');
    try {
      await loadIssue(entry);
      if (token !== navigation) return;
      state.day = date; state.page = 'all'; state.mode = 'all'; state.query = ''; $('#search').value = '';
      render(); scroll();
    } catch {
      if (token === navigation) $('#status').textContent = date + ' 读取失败，保留当前可用日报。';
    } finally { if (token === navigation) setBusy(false); }
  }
  async function navigateSection(category) {
    if (!state.index || !Object.hasOwn(CATEGORIES, category)) return;
    const token = ++navigation;
    state.page = category; state.mode = 'all'; state.query = ''; $('#search').value = '';
    render(); setBusy(true, '正在读取跨日期' + CATEGORIES[category] + '…'); scroll();
    await loadArchive();
    if (token === navigation) { render(); setBusy(false); }
  }
  async function start() {
    setBusy(true, '正在读取日报索引…');
    try {
      state.index = validateIndex(await json('./data/index.json?_=' + Date.now()));
      makeDates();
      for (const entry of state.index.issues.filter(entry => entry.date <= beijingDate(now()))) {
        try { await loadIssue(entry); state.day = entry.date; break; } catch {}
      }
      render();
      if (!state.day && state.index.issues.length) $('#status').textContent = '日报读取失败，暂无可用内容。';
    } catch { $('#status').textContent = '日报索引读取失败，请刷新重试。'; }
    finally { setBusy(false); }
  }
  $$('.section-link').forEach(button => button.addEventListener('click', () => navigateSection(button.dataset.page)));
  $('#back').addEventListener('click', () => { ++navigation; state.page = 'all'; render(); setBusy(false); scroll(); });
  $('#search').addEventListener('input', () => { state.query = $('#search').value; render(); });
  $$('.filter').forEach(button => button.addEventListener('click', async () => {
    if (!state.index) return;
    const token = ++navigation;
    state.mode = button.dataset.filter;
    if (state.mode === 'saved') {
      setBusy(true, '正在读取收藏对应的历史日报…'); await loadArchive();
      if (token !== navigation) return;
    }
    render(); setBusy(false);
  }));
  $('#compact').addEventListener('click', event => {
    const active = doc.body.classList.toggle('compact');
    event.currentTarget.textContent = active ? '完整阅读' : '精简阅读'; event.currentTarget.setAttribute('aria-pressed', String(active));
  });
  $('#theme').addEventListener('click', event => {
    const active = doc.body.classList.toggle('dark');
    event.currentTarget.textContent = active ? '浅色' : '深色'; event.currentTarget.setAttribute('aria-pressed', String(active));
  });
  return {start, navigateDate, navigateSection, getState: () => state};
}
if (typeof document !== 'undefined' && typeof window !== 'undefined') {
  createDailyDeck({document, window, fetch: window.fetch.bind(window)}).start();
}
