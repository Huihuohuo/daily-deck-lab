import {readFile, readdir, access} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {validateCollection, validateIndex, safeURL, CATEGORIES} from '../assets/data.mjs';
const root = fileURLToPath(new URL('../', import.meta.url));
const read = async path => JSON.parse(await readFile(join(root, path), 'utf8'));
const index = validateIndex(await read('data/index.json'));
const issues = await Promise.all(index.issues.map(entry => read('data/' + entry.date + '.json')));
validateCollection(index, issues, {allowTest:false});
const files = (await readdir(join(root, 'data'))).filter(file => /^\d{4}-\d{2}-\d{2}\.json$/.test(file));
if (files.length !== index.issues.length) throw new Error('存在未收录到索引的日报文件');
for (const issue of issues) for (const items of Object.values(issue.sections)) for (const item of items) {
  if (item.image?.src.startsWith('assets/')) await access(join(root, item.image.src));
}
const config = await read('config/sources.json');
if (config.schema_version !== 1 || !Array.isArray(config.sources)) throw new Error('信息源配置格式错误');
const sourceIds = new Set();
for (const source of config.sources) {
  if (!source.id || sourceIds.has(source.id) || !source.name || !safeURL(source.url) || typeof source.enabled !== 'boolean' ||
      !Array.isArray(source.categories) || !source.categories.every(category => Object.hasOwn(CATEGORIES, category))) throw new Error('信息源字段错误');
  sourceIds.add(source.id);
}
console.log('通过：' + issues.length + ' 份日报、日期索引、全局 ID、0—5 条限制、可选字段、站内配图及信息源配置。');
