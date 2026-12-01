// A small code window for spells: a textarea under a highlighted mirror, so editing stays native
// (undo, IME, screen readers) while the colours, the live "running now" marker and the Ward's
// squiggles sit on top.

import { useMemo, useRef } from "react";
import { COMPILER_WORDS, tokenize, VM, type Span, type Token } from "@possession/core";
import styles from "./CodeWindow.module.css";

export interface CodeMark {
  span: Span;
  kind: "error" | "active";
  title?: string;
}

const CONTROL = new Set(COMPILER_WORDS.map((w) => w.toLowerCase()));
const BASE = new VM({ parts: { led: 0, onboard: 0, pad: 0, button: 0, buzzer: 0, servo: 0 } });

function classify(tok: Token, prev: Token | undefined, defined: Set<string>): string {
  if (tok.kind === "comment" || tok.kind === "linecomment") return /^\(\s*.*--.*\)$/.test(tok.text) ? styles.effect : styles.comment;
  if (tok.kind === "string") return styles.string;
  if (tok.kind === "number") return styles.number;
  const w = tok.text.toLowerCase();
  if (prev && [":", "variable", "constant", "defer", "'", "[']", "is"].includes(prev.text.toLowerCase())) return styles.name;
  if (CONTROL.has(w)) return styles.control;
  const word = BASE.find(w);
  if (word) {
    if (word.group === "board" || word.group === "part") return styles.board;
    if (word.group === "spirit" || word.group === "time") return styles.spirit;
    return styles.builtin;
  }
  if (defined.has(w)) return styles.user;
  return styles.unknown;
}

export function highlight(src: string, marks: CodeMark[] = []): React.ReactNode[] {
  const toks = tokenize(src);
  const defined = new Set<string>();
  toks.forEach((t, i) => {
    const p = toks[i - 1];
    if (p && [":", "variable", "constant", "defer"].includes(p.text.toLowerCase())) defined.add(t.text.toLowerCase());
  });
  const out: React.ReactNode[] = [];
  let pos = 0;
  let prev: Token | undefined;
  toks.forEach((t, i) => {
    if (t.start > pos) out.push(src.slice(pos, t.start));
    const cls = [classify(t, prev, defined)];
    let title: string | undefined;
    for (const m of marks) {
      if (m.span.start < t.end && m.span.end > t.start) {
        cls.push(m.kind === "error" ? styles.markError : styles.markActive);
        title = m.title ?? title;
      }
    }
    out.push(
      <span key={i} className={cls.join(" ")} title={title}>
        {src.slice(t.start, t.end)}
      </span>,
    );
    pos = t.end;
    if (t.kind !== "comment" && t.kind !== "linecomment") prev = t;
  });
  if (pos < src.length) out.push(src.slice(pos));
  out.push("\n");
  return out;
}

export interface CodeWindowProps {
  value: string;
  onChange?: (v: string) => void;
  marks?: CodeMark[];
  readOnly?: boolean;
  label?: string;
  minRows?: number;
  placeholder?: string;
}

export function CodeWindow({ value, onChange, marks = [], readOnly, label = "Spell", minRows = 10, placeholder }: CodeWindowProps) {
  const pre = useRef<HTMLPreElement>(null);
  const lines = value.split("\n").length;
  const html = useMemo(() => highlight(value, marks), [value, marks]);
  return (
    <div className={styles.window} style={{ ["--rows" as string]: Math.max(minRows, lines) }}>
      <div className={styles.gutter} aria-hidden>
        {Array.from({ length: Math.max(minRows, lines) }, (_, i) => (
          <span key={i}>{i + 1}</span>
        ))}
      </div>
      <div className={styles.editor}>
        <pre ref={pre} className={styles.mirror} aria-hidden>
          {html}
        </pre>
        <textarea
          className={styles.input}
          value={value}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          readOnly={readOnly}
          aria-label={label}
          placeholder={placeholder}
          onChange={(e) => onChange?.(e.target.value)}
          onScroll={(e) => {
            if (pre.current) {
              pre.current.scrollTop = e.currentTarget.scrollTop;
              pre.current.scrollLeft = e.currentTarget.scrollLeft;
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Tab" && !readOnly) {
              e.preventDefault();
              const t = e.currentTarget;
              const s = t.selectionStart;
              const v = t.value.slice(0, s) + "  " + t.value.slice(t.selectionEnd);
              onChange?.(v);
              requestAnimationFrame(() => t.setSelectionRange(s + 2, s + 2));
            }
          }}
        />
      </div>
    </div>
  );
}
