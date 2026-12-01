const BLOCK_BREAK = /<\s*(br|\/p|\/div|\/li|\/h[1-6]|\/tr)\s*\/?>/gi;
const LIST_ITEM = /<\s*li[^>]*>/gi;
const TAG = /<[^>]+>/g;
const EXCESS_BLANK_LINES = /\n{3,}/g;

const ENTITIES: Record<string, string> = {
  '&nbsp;': ' ',
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
};

export function htmlToText(html: string | null | undefined): string {
  if (!html) return '';
  return html
    .replace(LIST_ITEM, '- ')
    .replace(BLOCK_BREAK, '\n')
    .replace(TAG, '')
    .replace(/&(nbsp|amp|lt|gt|quot|#39);/g, (entity) => ENTITIES[entity] ?? entity)
    .split('\n')
    .map((line) => line.trim())
    .join('\n')
    .replace(EXCESS_BLANK_LINES, '\n\n')
    .trim();
}
