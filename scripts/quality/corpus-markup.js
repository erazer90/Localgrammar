// Converts readable corpus markup into benchmark rows with UTF-16 offsets.
// Markup: [[original>>replacement|alternative::Kategorie]]. An empty original
// marks an insertion, e.g. [[>>,::Zeichensetzung]].
const marker = /\[\[([^>\]]*)>>([^:\]]*)::([^\]]+)\]\]/gu;

export function parseMarkup(source) {
  const edits = [];
  let text = "";
  let cursor = 0;
  for (const match of source.matchAll(marker)) {
    text += source.slice(cursor, match.index);
    const [, original, replacements, category] = match;
    edits.push({ start: text.length, end: text.length + original.length, category,
      replacements: replacements.split("|") });
    text += original;
    cursor = match.index + match[0].length;
  }
  text += source.slice(cursor);
  if (/\[\[|\]\]/u.test(text)) throw new Error(`Invalid corpus markup: ${source}`);
  return { text, edits };
}

export function buildCorpus(entries) {
  return entries.map(([id, genre, source]) => ({ id, genre, ...parseMarkup(source) }));
}
