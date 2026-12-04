// Forth source → tokens with positions, so the editor can highlight and the Ward can point at
// the exact word it rejects. Comments are kept as tokens: `( a b -- c )` after `: name` is how
// a spell declares its stack effect.

export type TokenKind = "word" | "number" | "comment" | "linecomment" | "string";

export interface Span {
  start: number; // char offset, inclusive
  end: number; // char offset, exclusive
  line: number; // 1-based
  col: number; // 1-based
}

export interface Token extends Span {
  kind: TokenKind;
  text: string; // as written (for strings: the content between `." ` and `"`)
}

const NUMBER = /^(-?\d+|\$-?[0-9a-f]+)$/i;

export function parseNumber(text: string): number | undefined {
  if (!NUMBER.test(text)) return undefined;
  const n = text.startsWith("$") ? parseInt(text.slice(1), 16) : parseInt(text, 10);
  return n | 0;
}

export function tokenize(src: string): Token[] {
  const out: Token[] = [];
  let i = 0;
  let line = 1;
  let lineStart = 0;
  const isSpace = (c: string | undefined) => c === " " || c === "\t" || c === "\n" || c === "\r";

  const advanceTo = (to: number) => {
    for (; i < to; i++) {
      if (src[i] === "\r") {
        line++;
        lineStart = i + 1;
      } else if (src[i] === "\n") {
        if (i === 0 || src[i - 1] !== "\r") line++;
        lineStart = i + 1;
      }
    }
  };

  while (i < src.length) {
    if (isSpace(src[i])) {
      advanceTo(i + 1);
      continue;
    }
    const start = i;
    const tokLine = line;
    const col = i - lineStart + 1;
    let end = i;
    while (end < src.length && !isSpace(src[end])) end++;
    const text = src.slice(start, end);

    if (text === "\\") {
      const newline = src.slice(end).search(/[\r\n]/);
      const e = newline === -1 ? src.length : end + newline;
      out.push({ kind: "linecomment", text: src.slice(start, e), start, end: e, line: tokLine, col });
      advanceTo(e);
      continue;
    }
    if (text === "(") {
      let e = src.indexOf(")", end);
      e = e === -1 ? src.length : e + 1;
      out.push({ kind: "comment", text: src.slice(start, e), start, end: e, line: tokLine, col });
      advanceTo(e);
      continue;
    }
    if (text === '."') {
      let e = src.indexOf('"', end + 1);
      const content = src.slice(end + 1, e === -1 ? src.length : e);
      e = e === -1 ? src.length : e + 1;
      out.push({ kind: "string", text: content, start, end: e, line: tokLine, col });
      advanceTo(e);
      continue;
    }
    out.push({
      kind: parseNumber(text) === undefined ? "word" : "number",
      text,
      start,
      end,
      line: tokLine,
      col,
    });
    advanceTo(end);
  }
  return out;
}

/** `( a b -- c )` → { in: ["a","b"], out: ["c"] }, or undefined if it isn't a stack comment. */
export function parseStackComment(text: string): { in: string[]; out: string[] } | undefined {
  const m = /^\(\s*(.*?)\s*--\s*(.*?)\s*\)$/s.exec(text.trim());
  if (!m) return undefined;
  const split = (s: string) => s.split(/\s+/).filter(Boolean);
  return { in: split(m[1]), out: split(m[2]) };
}
