import {FIELDS, formatTimestamp, safeURL} from './data.mjs';
export function node(document, tag, className, content) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (content != null) element.textContent = content;
  return element;
}
function paragraph(document, label, value) {
  const p = node(document, 'p', 'detail-line');
  p.append(node(document, 'strong', '', label + '：'), document.createTextNode(value));
  return p;
}
function link(document, label, url) {
  const a = node(document, 'a', '', label);
  a.href = safeURL(url); a.target = '_blank'; a.rel = 'noopener noreferrer'; return a;
}
export function renderStory(document, row, category, {saved = new Set(), onSave = () => {}} = {}) {
  const {item, date, is_test} = row;
  const article = node(document, 'article', 'story');
  article.dataset.id = item.id;
  if (item.layout === 'wide') article.classList.add('story-wide');
  const eyebrow = node(document, 'div', 'eyebrow');
  eyebrow.append(node(document, 'span', '', date + (is_test ? ' · 测试数据' : '') + (row.snapshot ? ' · 本地收藏副本' : '')));
  for (const tag of item.tags || []) eyebrow.append(node(document, 'span', 'tag', tag));
  article.append(eyebrow, node(document, 'h3', '', item.title));
  if (item.image) {
    const figure = node(document, 'figure', 'story-visual');
    const img = node(document, 'img');
    img.src = safeURL(item.image.src, {image: true}); img.alt = item.image.alt;
    img.loading = 'lazy'; img.decoding = 'async';
    figure.append(img);
    img.addEventListener('error', () => {
      img.hidden = true;
      figure.append(node(document, 'figcaption', 'image-failure', '图片暂时无法加载，可继续阅读正文。'));
    }, {once:true});
    if (item.image.caption) figure.append(node(document, 'figcaption', '', item.image.caption));
    article.append(figure);
  }
  article.append(node(document, 'p', 'story-summary', item.summary));
  const full = node(document, 'div', 'full-copy');
  for (const [key, label] of Object.entries(FIELDS[category])) {
    if (item[key]?.trim()) full.append(paragraph(document, label, item[key]));
  }
  if (category === 'creative' && item.author) {
    const p = node(document, 'p', 'detail-line');
    p.append(node(document, 'strong', '', '原作者：'));
    p.append(item.author.url ? link(document, item.author.name || '作者主页', item.author.url) : document.createTextNode(item.author.name));
    full.append(p);
  }
  if (category === 'product' && item.heat) {
    if (item.heat.label?.trim()) full.append(paragraph(document, '热度', item.heat.label));
    if (item.heat.evidence?.trim()) full.append(paragraph(document, '热度依据', item.heat.evidence));
  }
  article.append(full);
  const sources = node(document, 'div', 'source-line');
  if (item.sources?.length) {
    sources.append(document.createTextNode('信息来源：'));
    item.sources.forEach((source, i) => {
      if (i) sources.append(document.createTextNode(' · '));
      sources.append(source.url ? link(document, source.name, source.url) : node(document, 'span', '', source.name));
    });
  }
  if (sources.childNodes.length) article.append(sources);
  const links = node(document, 'div', 'links');
  if (item.original_url) links.append(link(document, '阅读原文', item.original_url));
  if (category === 'product' && item.experience_url) links.append(link(document, '体验产品', item.experience_url));
  if (category === 'creative' && item.demo_url) links.append(link(document, '体验演示', item.demo_url));
  if (category === 'creative' && item.source_code_url) links.append(link(document, '查看源码', item.source_code_url));
  if (links.childNodes.length) article.append(links);
  const times = node(document, 'div', 'story-times');
  if (item.published_at) times.append(node(document, 'span', '', '发布：' + formatTimestamp(item.published_at)));
  times.append(node(document, 'span', '', '收录：' + formatTimestamp(item.collected_at)));
  article.append(times);
  const button = node(document, 'button', 'save');
  button.type = 'button'; button.setAttribute('aria-label', (saved.has(item.id) ? '取消收藏：' : '收藏：') + item.title);
  button.setAttribute('aria-pressed', String(saved.has(item.id)));
  // Fixed icon from the accepted prototype. No JSON content is parsed as HTML.
  button.innerHTML = '<svg class="save-fire" aria-hidden="true" viewBox="0 0 24 24"><path d="M12 3c3 5 1 7 4 9 1-1 2-3 2-4 5 7 3 13-6 13-8 0-11-7-5-12 0 3 2 4 2 4 2-3 4-6 3-10z"/></svg>';
  button.addEventListener('click', () => onSave(item.id));
  article.append(button);
  return article;
}
