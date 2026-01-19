export const stripHtml = (text: any): string => {
  return String(text || '')
    .replace(/<em\s+class=\"keyword\">/g, '')
    .replace(/<em\s+class="keyword">/g, '')
    .replace(/<\/em>/g, '');
};
