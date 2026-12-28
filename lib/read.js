import { ResumeError, clean } from './score.js';

const MOST = 8 * 1024 * 1024;

/** Turns a PDF, a Word file or a text file into text. The file stays on the visitor's device. */
export async function readResume(file) {
  if (file.size > MOST) throw new ResumeError('This file is larger than 8 MB. A resume is usually below 1 MB, so export it again with smaller pictures.');
  const name = file.name.toLowerCase();
  const data = new Uint8Array(await file.arrayBuffer());
  const starts = String.fromCharCode(...data.slice(0, 4));
  if (starts === '%PDF' || name.endsWith('.pdf')) return readPdf(data);
  if (starts.startsWith('PK') && name.endsWith('.docx')) return readWord(data);
  if (name.endsWith('.txt') || name.endsWith('.md')) return { text: clean(new TextDecoder().decode(data)), pages: null, columns: null };
  throw new ResumeError(name.endsWith('.doc') ? 'Old .doc files can\'t be read here. Save it as .docx or PDF first.' : 'Please choose a PDF, a Word file (.docx) or a text file.');
}

async function readPdf(data) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc ||= new URL('pdfjs-dist/legacy/build/pdf.worker.min.mjs', import.meta.url).href;
  let file;
  try { file = await pdfjs.getDocument({ data }).promise; } catch (error) {
    throw new ResumeError(error?.name === 'PasswordException' ? 'This PDF has a password. Save a copy without one and try again.' : 'This PDF can\'t be opened. Export it again from Word or Google Docs.');
  }
  const pages = [];
  for (let number = 1; number <= Math.min(file.numPages, 8); number += 1) {
    const page = await file.getPage(number);
    const { items } = await page.getTextContent();
    pages.push(layout(items.filter((item) => item.str?.trim()).map((item) => ({ text: item.str, x: item.transform[4], y: item.transform[5], width: item.width, size: Math.hypot(item.transform[2], item.transform[3]) || item.height || 10 })), page.getViewport({ scale: 1 }).width));
  }
  return { text: clean(pages.map(({ text }) => text).join('\n')), pages: file.numPages, columns: pages.some(({ columns }) => columns === 2) ? 2 : 1 };
}

/** Puts the pieces of a page back into lines, and one column after the other. */
export function layout(items, width) {
  const rows = [];
  for (const item of [...items].sort((a, b) => b.y - a.y || a.x - b.x)) {
    const row = rows.find((one) => Math.abs(one.y - item.y) < Math.max(2, Math.min(one.size, item.size) * 0.4));
    if (row) row.items.push(item); else rows.push({ y: item.y, size: item.size, items: [item] });
  }
  // A row falls apart into parts where the gap is much wider than a space.
  const parts = rows.flatMap((row) => {
    const out = [];
    for (const item of row.items.sort((a, b) => a.x - b.x)) {
      const last = out.at(-1);
      const gap = last ? item.x - last.end : 0;
      if (last && gap < item.size * 1.6) { last.text += (gap > item.size * 0.12 && !/\s$/.test(last.text) && !/^\s/.test(item.text) ? ' ' : '') + item.text; last.end = item.x + item.width; } else out.push({ text: item.text, x: item.x, end: item.x + item.width, y: row.y, size: row.size });
    }
    return out;
  });
  const lines = (some) => {
    const seen = [];
    for (const part of some) { const last = seen.at(-1); if (last && last.y === part.y) last.text += (/^[•●▪◦○‣·*-]$/.test(last.text.trim()) ? ' ' : '  ') + part.text; else { if (last && last.y - part.y > part.size * 2.2) seen.push({ text: '', y: NaN }); seen.push({ ...part }); } }
    return seen.map(({ text }) => text).join('\n');
  };
  // Many parts that begin at the same place in the middle of the page are a second column.
  const middle = parts.filter(({ x }) => x > width * 0.22 && x < width * 0.68);
  let edge = 0;
  let most = 0;
  for (const { x } of middle) { const count = middle.filter((part) => Math.abs(part.x - x) < 4).length; if (count > most) { most = count; edge = x; } }
  const left = parts.filter(({ x, end }) => x < edge - 8 && end < edge + 2).length;
  const across = parts.filter(({ x, end }) => x < edge - 8 && end > edge + 12).length;
  if (most >= 8 && left >= 6 && across <= Math.max(3, parts.length * 0.12)) {
    const top = Math.max(...parts.filter(({ x }) => Math.abs(x - edge) < 4).map(({ y }) => y));
    const head = parts.filter(({ x, end, y }) => y > top + 4 || (x < edge - 8 && end > edge + 12));
    const rest = parts.filter((part) => !head.includes(part));
    return { columns: 2, text: [head, rest.filter(({ x }) => x < edge - 8), rest.filter(({ x }) => x >= edge - 8)].map(lines).join('\n\n') };
  }
  return { columns: 1, text: lines(parts) };
}

async function readWord(data) {
  const { unzipSync, strFromU8 } = await import('fflate');
  let xml;
  try {
    const files = unzipSync(data, { filter: ({ name, originalSize }) => /^word\/(document|header\d*)\.xml$/.test(name) && originalSize < 20 * 1024 * 1024 });
    xml = Object.keys(files).sort((a, b) => b.localeCompare(a)).map((name) => strFromU8(files[name])).join('');
  } catch { xml = ''; }
  if (!xml) throw new ResumeError('This Word file can\'t be opened. Save it again, or export it as a PDF.');
  return { text: wordText(xml), pages: null, columns: /<w:cols[^>]*w:num="[2-9]"/.test(xml) ? 2 : 1 };
}

export function wordText(xml) {
  const codes = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
  return clean(xml.replace(/<w:p[ >](?:(?!<\/w:p>)[\s\S])*?(?:<w:numPr>|<w:pStyle w:val="List[^>]*>)/g, (all) => `${all}\u0001`).replace(/<w:(?:instrText|delText)[^>]*>[\s\S]*?<\/w:(?:instrText|delText)>/g, '').replace(/<w:tab\/>/g, ' ').replace(/<w:br[^>]*\/>|<\/w:p>/g, '\n').replace(/<[^>]+>/g, '').replace(/\u0001/g, '• ').replace(/&#(x?)([\da-f]+);/gi, (all, hex, code) => String.fromCodePoint(parseInt(code, hex ? 16 : 10))).replace(/&(amp|lt|gt|quot|apos);/g, (all, name) => codes[name]));
}
