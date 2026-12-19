// Cloze helpers: {{c1::answer}} or {{c1::answer::hint}}

const CLOZE_RE = /\{\{c(\d+)::([\s\S]*?)(?:::([\s\S]*?))?\}\}/g;

export function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Sorted unique cloze numbers, e.g. [1, 2, 3] */
export function clozeOrds(text: string): number[] {
  const set = new Set<number>();
  for (const m of text.matchAll(CLOZE_RE)) set.add(parseInt(m[1], 10));
  return [...set].sort((a, b) => a - b);
}

export function nextClozeNumber(text: string): number {
  const ords = clozeOrds(text);
  return ords.length ? ords[ords.length - 1] + 1 : 1;
}

/**
 * Render a cloze card as safe HTML.
 * front: the active cloze is hidden ([...] or [hint]); back: it is revealed.
 * Other clozes are shown as plain text.
 */
export function renderCloze(text: string, ord: number, side: 'front' | 'back'): string {
  const escaped = escapeHtml(text);
  const html = escaped.replace(CLOZE_RE, (_all, n, answer, hint) => {
    if (parseInt(n, 10) !== ord) return answer;
    if (side === 'front') return `<span class="cloze-blank">[${hint ? hint : '...'}]</span>`;
    return `<span class="cloze-answer">${answer}</span>`;
  });
  return html.replace(/\n/g, '<br>');
}

/** Plain text of the cloze answer(s) for the active ord (used for the browser list). */
export function clozePlain(text: string): string {
  return text.replace(CLOZE_RE, (_a, _n, answer) => answer);
}

/** Wrap a selected range in a new cloze deletion. */
export function wrapCloze(text: string, start: number, end: number): { text: string; cursor: number } {
  const n = nextClozeNumber(text);
  const selected = text.slice(start, end) || '...';
  const wrapped = `{{c${n}::${selected}}}`;
  return { text: text.slice(0, start) + wrapped + text.slice(end), cursor: start + wrapped.length };
}
