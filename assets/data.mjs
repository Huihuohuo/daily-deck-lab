export const CATEGORIES = Object.freeze({ai: 'AI 资讯', product: '产品发现', creative: '创意交互', business: '商业机会'});
export const FIELDS = Object.freeze({
  ai: {update: '更新内容', impact: '实际影响', conditions: '使用条件或限制'},
  product: {core_features: '核心功能或玩法', recommendation: '推荐理由', replication_difficulty: '复刻难度', ideas: '衍生创意'},
  creative: {interaction_mechanism: '交互机制', creative_highlights: '创意亮点', implementation: '实现方式', replication_difficulty: '复刻难度', application_ideas: '应用灵感'},
  business: {demand: '需求', evidence: '需求证据', entry_point: '切入方向', difficulty: '实现难度', monetization: '变现潜力'}
});
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const assert = (condition, message) => { if (!condition) throw new Error(message); };
const text = value => typeof value === 'string' && value.trim().length > 0;
export function validDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}
export const validTimestamp = value => typeof value === 'string' &&
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) &&
  validDate(value.slice(0, 10)) && Number.isFinite(Date.parse(value));
export function beijingDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit'}).formatToParts(now);
  return ['year', 'month', 'day'].map(type => parts.find(p => p.type === type).value).join('-');
}
export function formatTimestamp(value) {
  return new Intl.DateTimeFormat('zh-CN', {timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false}).format(new Date(value)) + '（北京时间）';
}
// JSON cannot introduce scripts, embedded HTML, traversal paths, or executable URLs.
export function safeURL(value, {image = false} = {}) {
  if (!text(value)) return null;
  if (/^https:\/\//i.test(value)) {
    try { const url = new URL(value); return url.username || url.password ? null : url.href; } catch { return null; }
  }
  if (image && /^assets\/[a-zA-Z0-9_/-]+\.(?:svg|png|jpe?g|webp|avif)$/i.test(value) && !value.includes('..')) return './' + value;
  return null;
}
export function validateIndex(index) {
  assert(object(index) && index.schema_version === 1 && index.timezone === 'Asia/Shanghai' && Array.isArray(index.issues), '日报索引格式不正确');
  const dates = new Set();
  for (const issue of index.issues) {
    assert(object(issue) && validDate(issue.date) && validTimestamp(issue.updated_at) && typeof issue.is_test === 'boolean', '索引日期或更新时间不正确');
    assert(!dates.has(issue.date), '索引中存在重复日期：' + issue.date);
    dates.add(issue.date);
  }
  return {...index, issues: [...index.issues].sort((a, b) => b.date.localeCompare(a.date))};
}
export function validateIssue(issue, expected) {
  assert(object(issue) && issue.schema_version === 1 && validDate(issue.date) && validTimestamp(issue.updated_at) &&
    typeof issue.is_test === 'boolean' && object(issue.sections), '日报格式不正确');
  if (expected) {
    assert(issue.date === expected.date && issue.updated_at === expected.updated_at && issue.is_test === expected.is_test, '日报与索引信息不一致：' + expected.date);
  }
  assert(issue.letter == null || typeof issue.letter === 'string', '来信必须是文本');
  assert(Object.keys(issue.sections).every(k => Object.hasOwn(CATEGORIES, k)), '日报包含未知栏目');
  // Old V1.0 records omit creative. Normalize without mutating the supplied object.
  if (issue.sections.creative === undefined) issue = {...issue, sections: {...issue.sections, creative: []}};
  const ids = new Set();
  for (const category of Object.keys(CATEGORIES)) {
    const items = issue.sections[category];
    assert(Array.isArray(items) && items.length <= 5, category + ' 必须为 0—5 条资讯');
    for (const item of items) {
      assert(object(item) && text(item.id) && /^[a-zA-Z0-9_:-]{1,128}$/.test(item.id), '资讯 ID 不正确');
      assert(!ids.has(item.id), '重复资讯 ID：' + item.id); ids.add(item.id);
      assert(text(item.title) && text(item.summary) && validTimestamp(item.collected_at), '资讯缺少标题、摘要或收录时间：' + item.id);
      for (const key of ['published_at']) assert(item[key] == null || item[key] === '' || validTimestamp(item[key]), key + ' 格式不正确');
      for (const key of Object.keys(FIELDS[category])) assert(item[key] == null || typeof item[key] === 'string', key + ' 必须是文本');
      assert(item.tags == null || Array.isArray(item.tags) && item.tags.every(text), '标签格式不正确');
      assert(item.sources == null || Array.isArray(item.sources) && item.sources.every(s => object(s) && text(s.name) && (s.url == null || s.url === '' || safeURL(s.url))), '来源格式不正确');
      for (const key of ['original_url', 'experience_url', ...(category === 'creative' ? ['demo_url', 'source_code_url'] : [])]) assert(item[key] == null || item[key] === '' || safeURL(item[key]), key + ' 必须是 HTTPS 链接');
      if (category === 'creative' && item.author != null) {
        assert(object(item.author) && (text(item.author.name) || safeURL(item.author.url)) &&
          (item.author.name == null || text(item.author.name)) &&
          (item.author.url == null || item.author.url === '' || safeURL(item.author.url)), '原作者格式不正确');
      }
      if (item.image != null) assert(object(item.image) && safeURL(item.image.src, {image: true}) && text(item.image.alt) && (item.image.caption == null || typeof item.image.caption === 'string'), '配图格式不正确');
      if (item.heat != null) assert(object(item.heat) && ['label', 'evidence'].every(k => item.heat[k] == null || typeof item.heat[k] === 'string'), '热度格式不正确');
      assert(item.layout == null || ['standard', 'wide'].includes(item.layout), '未知排版类型');
    }
  }
  return issue;
}
export function validateCollection(index, issues, {allowTest = true} = {}) {
  const manifest = validateIndex(index), ids = new Set();
  if (!allowTest) assert(manifest.issues.every(entry => !entry.is_test), '正式数据禁止测试日报；请仅在 tests/fixtures 或隔离环境测试');
  assert(issues.length === manifest.issues.length, '日报数量与索引不一致');
  const byDate = new Map(issues.map(issue => [issue.date, issue]));
  for (const entry of manifest.issues) {
    const issue = validateIssue(byDate.get(entry.date), entry);
    for (const category of Object.keys(CATEGORIES)) for (const item of issue.sections[category]) {
      assert(!ids.has(item.id), '跨日期重复资讯 ID：' + item.id); ids.add(item.id);
    }
  }
  return manifest;
}
export function matchesQuery(row, query = '') {
  const q = query.trim().toLocaleLowerCase();
  if (!q) return true;
  const item = row.item;
  const content = [row.date, CATEGORIES[row.category] || '', item.title, item.summary,
    ...(item.tags || []), ...(item.sources || []).map(source => source.name),
    ...Object.keys(FIELDS[row.category] || {}).map(key => item[key] || ''),
    item.heat?.label || '', item.heat?.evidence || '', row.category === 'creative' ? item.author?.name || '' : ''].join(' ').toLocaleLowerCase();
  return content.includes(q);
}
export function rowsFor(issues, category, {date = null, saved = null, query = ''} = {}) {
  return [...issues].sort((a, b) => b.date.localeCompare(a.date))
    .filter(issue => !date || issue.date === date)
    .flatMap(issue => (issue.sections[category] || []).map(item => ({date: issue.date, is_test: issue.is_test, category, item})))
    .filter(row => (!saved || saved.has(row.item.id)) && matchesQuery(row, query));
}
export function groupMonths(entries) {
  const groups = new Map();
  for (const entry of [...entries].sort((a, b) => b.date.localeCompare(a.date))) {
    const month = entry.date.slice(0, 7);
    if (!groups.has(month)) groups.set(month, []);
    groups.get(month).push(entry);
  }
  return groups;
}
export function issueURL(entry) {
  return './data/' + entry.date + '.json?rev=' + encodeURIComponent(entry.updated_at);
}
