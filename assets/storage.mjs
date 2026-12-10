import {CATEGORIES, validateIssue, validDate} from './data.mjs';
export const SAVED_KEY = 'daily-deck-v2-saved';
export const LEGACY_KEY = 'daily-deck-v1-saved';
export const THEME_KEY = 'daily-deck-theme';

export function validSavedRow(row) {
  if (!row || !Object.hasOwn(CATEGORIES, row.category) || !validDate(row.date) || typeof row.is_test !== 'boolean') return false;
  try {
    validateIssue({schema_version:1, date:row.date, updated_at:row.item.collected_at, is_test:row.is_test,
      sections:{ai:[],product:[],creative:[],business:[],[row.category]:[row.item]}});
    return true;
  } catch { return false; }
}
export function restoreSaved(storage) {
  const records = new Map(), legacy = new Set();
  let warning = '';
  try {
    const raw = storage.getItem(SAVED_KEY);
    if (raw !== null) {
      const value = JSON.parse(raw);
      if (value?.version !== 2 || !Array.isArray(value.records) || !Array.isArray(value.legacy_ids)) throw new Error('Invalid storage');
      for (const row of value.records) {
        if (validSavedRow(row)) records.set(row.item.id, row);
        else warning = '部分收藏记录无法读取，已保留可恢复的内容。';
      }
      for (const id of value.legacy_ids) if (typeof id === 'string' && !records.has(id)) legacy.add(id);
    } else {
      const value = JSON.parse(storage.getItem(LEGACY_KEY) || '[]');
      if (!Array.isArray(value)) throw new Error('Invalid legacy storage');
      for (const id of value) if (typeof id === 'string') legacy.add(id);
    }
  } catch { warning = '本地收藏无法读取或已损坏；现有存储不会被自动清除。'; }
  return {records, legacy, warning};
}
export function persistSaved(storage, records, legacy) {
  try {
    storage.setItem(SAVED_KEY, JSON.stringify({version:2, records:[...records.values()], legacy_ids:[...legacy]}));
    return '';
  } catch { return '收藏仅在当前页面保留：浏览器未能保存，刷新后可能丢失本次修改。'; }
}
