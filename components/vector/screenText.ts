import type { Content } from "@/lib/content";
import { PICTURE } from "./project";

/**
 * What the tube says: a short boot sequence, then a plain text viewer that
 * lists the experience. Everything is laid out on a grid of character cells,
 * exactly as the 3D version paints it.
 */

export type Tone = 0 | 1 | 2;
export interface Span {
  col: number;
  text: string;
  tone: Tone;
  /** Makes the span a link. */
  href?: string;
}
export type Line = Span[] | "rule";

export const COMMAND = "experience";
/** Seconds after power-on. */
export const T = { post: 0.38, cpu: 0.47, memory: 0.54, memoryDone: 0.77, dos: 0.86, prompt: 1.07, type: 1.14 };
const TYPE_STEP = 0.032;
export const T_VIEW = T.type + COMMAND.length * TYPE_STEP + 0.16;

/** Width of one character of the terminal face, as a share of its height. */
const ADVANCE = 0.4;

export interface Grid {
  cols: number;
  rows: number;
  /** Size of one character cell, and of the type, in drawing units. */
  cw: number;
  lh: number;
  font: number;
  padX: number;
  padY: number;
}

/** Fewer, larger characters for narrow screens. */
export function grid(compact: boolean): Grid {
  const cols = compact ? 40 : 80;
  const padX = PICTURE.w * 0.05;
  const padY = PICTURE.h * 0.052;
  const cw = (PICTURE.w - padX * 2) / cols;
  const font = cw / ADVANCE;
  const lh = font * 1.02;
  return { cols, rows: Math.floor((PICTURE.h - padY * 2) / lh + 0.02), cw, lh, font, padX, padY };
}

function wrap(text: string, width: number) {
  const out: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    if (line && line.length + 1 + word.length > width) {
      out.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (line) out.push(line);
  return out;
}

const pretty = (href: string) =>
  href.replace(/^mailto:/, "").replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

export interface Doc {
  lines: Line[];
  /** Logo file for the entry whose title sits on a given line. */
  marks: Map<number, string>;
}

export function buildDoc(content: Content, g: Grid): Doc {
  const c = g.cols;
  const wide = c >= 56;
  const lines: Line[] = [];
  const marks = new Map<number, string>();
  const heading = (text: string) => {
    if (lines.length) lines.push([]);
    lines.push([{ col: 1, text: text.toUpperCase(), tone: 2 }], "rule");
  };

  for (const section of content.sections) {
    heading(section.heading);
    // A logo stands two rows tall beside the entry, so every entry in the section steps right.
    const inset = section.entries.some((e) => e.logo) ? Math.ceil((g.lh * 2) / g.cw) + 1 : 0;
    const left = 1 + inset;
    const width = c - 2 - inset;
    section.entries.forEach((entry, i) => {
      if (i) lines.push([]);
      if (entry.logo) marks.set(lines.length, entry.logo);
      const title: Span = { col: left, text: entry.title.slice(0, width), tone: 2 };
      if (wide) {
        lines.push([title, { col: c - 1 - entry.dates.length, text: entry.dates, tone: 0 }]);
      } else {
        lines.push([title], [{ col: left, text: entry.dates, tone: 0 }]);
      }
      const role = entry.location ? `${entry.subtitle}, ${entry.location}` : entry.subtitle;
      for (const text of wrap(role, width)) lines.push([{ col: left, text, tone: 1 }]);
      if (entry.note) {
        for (const text of wrap(entry.note, width)) lines.push([{ col: left, text, tone: 0 }]);
      }
    });
  }

  if (content.links.length) {
    heading("Contact");
    for (const link of content.links) {
      lines.push([
        { col: 1, text: link.label, tone: 1, href: link.href },
        { col: 11, text: pretty(link.href).slice(0, c - 12), tone: 0, href: link.href },
      ]);
    }
  }
  return { lines, marks };
}

/** The boot text as it stands `e` seconds after power-on. */
export function bootLines(e: number, badge: string) {
  const out: string[] = [];
  if (e >= T.post) out.push(`${badge}-BIOS 4.51  (C) 1994`);
  if (e >= T.cpu) out.push("486DX2 CPU at 66MHz");
  if (e >= T.memory) {
    const done = Math.min(1, (e - T.memory) / (T.memoryDone - T.memory));
    const kb = Math.floor((done * 16384) / 1024) * 1024;
    out.push(`Memory Test: ${String(kb).padStart(5)}K${done >= 1 ? " OK" : ""}`);
  }
  if (e >= T.dos) out.push("", "Starting DOS...");
  if (e >= T.prompt) {
    const typed = Math.max(0, Math.min(COMMAND.length, Math.floor((e - T.type) / TYPE_STEP)));
    out.push("", `C:\\>${COMMAND.slice(0, typed)}`);
  }
  return out;
}
