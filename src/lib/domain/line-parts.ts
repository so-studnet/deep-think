// 本文の 1 行を、表示のために「ト書き（[...]）」と「言い換えの対象」で区切る。
// 対象がト書きの中にあってもよい（例：[looking round; taking the hint; and rising]）。

export type LinePart = { text: string; direction: boolean; target: boolean };

export function lineParts(text: string, target?: string): LinePart[] {
  const n = text.length;
  const direction = new Array<boolean>(n).fill(false);
  for (const m of text.matchAll(/\[[^\]]*\]/g)) {
    for (let i = m.index; i < m.index + m[0].length; i++) direction[i] = true;
  }
  const isTarget = new Array<boolean>(n).fill(false);
  const at = target ? text.indexOf(target) : -1;
  if (target && at >= 0) for (let i = at; i < at + target.length; i++) isTarget[i] = true;

  const parts: LinePart[] = [];
  for (let i = 0; i < n; i++) {
    const last = parts.at(-1);
    if (last && last.direction === direction[i] && last.target === isTarget[i]) last.text += text[i];
    else parts.push({ text: text[i], direction: direction[i], target: isTarget[i] });
  }
  return parts;
}
