import type { Content } from "@/lib/content";

/**
 * What the tube shows. Draws a short boot sequence, then a plain text viewer
 * listing the experience, onto a canvas the scene uses as a texture.
 */

const W = 1280;
const H = 960;

type Tone = 0 | 1 | 2;
interface Span {
  col: number;
  text: string;
  tone: Tone;
  /** Makes the span part of a link. */
  href?: string;
}
type Line = Span[] | "rule";

const INK = ["#85837c", "#cfcdc5", "#ffffff"];
const GLOW = ["rgba(160,170,200,0.35)", "rgba(190,200,230,0.55)", "rgba(210,220,255,0.8)"];

const COMMAND = "experience";
/** Seconds after power-on. */
const T = { post: 0.32, cpu: 0.4, memory: 0.46, memoryDone: 0.65, dos: 0.73, prompt: 0.91, type: 0.97 };
const TYPE_STEP = 0.027;
const T_VIEW = T.type + COMMAND.length * TYPE_STEP + 0.14;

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

export class Terminal {
  readonly canvas: HTMLCanvasElement;
  /** Called after every repaint so the texture can be uploaded again. */
  onDraw: () => void = () => {};

  private ctx: CanvasRenderingContext2D;
  private family = "ui-monospace, Menlo, monospace";
  private cols = 80;
  private rows = 22;
  private cw = 16;
  private lh = 40;
  private fontPx = 40;
  private padX = 64;
  private padY = 50;
  private doc: Line[] = [];
  private scroll = 0;
  private startedAt: number | null = null;
  private painted = "";
  private touch = false;
  /** Line of `doc` holding the link under the pointer, and where the pointer is on the picture. */
  private hover: number | null = null;
  private pointer: [number, number] | null = null;
  /** Logo file for the entry whose title sits on a given line of `doc`. */
  private marks = new Map<number, string>();
  /** Logos tinted to the screen's ink, keyed by file and size. */
  private stamps = new Map<string, HTMLCanvasElement>();
  private images = new Map<string, HTMLImageElement>();

  constructor(private content: Content) {
    this.canvas = document.createElement("canvas");
    this.canvas.width = W;
    this.canvas.height = H;
    this.ctx = this.canvas.getContext("2d")!;
    for (const section of content.sections) {
      for (const entry of section.entries) {
        if (!entry.logo || this.images.has(entry.logo)) continue;
        const img = new Image();
        img.onload = () => {
          this.painted = "";
        };
        img.src = entry.logo;
        this.images.set(entry.logo, img);
      }
    }
    this.layout();
    this.ctx.fillStyle = "#000";
    this.ctx.fillRect(0, 0, W, H);
  }

  setFont(family: string) {
    this.family = family;
    this.layout();
  }

  /** Fewer, larger characters for narrow screens; hints worded for touch. */
  setMode(compact: boolean, touch: boolean) {
    const cols = compact ? 40 : 80;
    if (cols === this.cols && touch === this.touch) return;
    this.cols = cols;
    this.touch = touch;
    this.layout();
  }

  start(now: number) {
    this.startedAt = now;
    this.scroll = 0;
    this.painted = "";
  }

  /** Leaves the last frame in place, so the picture can collapse as the tube shuts off. */
  stop() {
    this.startedAt = null;
    this.pointer = null;
    this.hover = null;
  }

  /**
   * Tells the screen where the pointer is, as fractions of the picture from
   * its top left corner, or null when it has left. Returns the address of
   * the link under it, if any; that link is drawn underlined.
   */
  point(at: [number, number] | null) {
    this.pointer = at;
    let hover: number | null = null;
    let href: string | null = null;
    if (at && this.startedAt !== null && !this.busy) {
      const i = Math.floor((at[1] * H - this.padY) / this.lh) - 2;
      const line = i >= 0 && i < this.viewRows ? this.doc[this.scroll + i] : undefined;
      if (Array.isArray(line) && line[0]?.href) {
        const col = (at[0] * W - this.padX) / this.cw;
        const last = line[line.length - 1];
        if (col >= line[0].col - 0.5 && col <= last.col + last.text.length + 0.5) {
          hover = this.scroll + i;
          href = line[0].href;
        }
      }
    }
    this.hover = hover;
    return href;
  }

  get busy() {
    return this.startedAt !== null && (performance.now() - this.startedAt) / 1000 < T_VIEW;
  }

  /** Rows left for the list: all but the title, the hint and a blank row beside each. */
  private get viewRows() {
    return this.rows - 4;
  }

  private get maxScroll() {
    return Math.max(0, this.doc.length - this.viewRows);
  }

  /** Height of one text row as a fraction of the picture. */
  get rowFraction() {
    return this.lh / H;
  }

  scrollBy(lines: number) {
    this.scroll = Math.min(this.maxScroll, Math.max(0, this.scroll + lines));
    // The list has moved under a pointer that has not.
    this.point(this.pointer);
  }

  /** Returns true when the key did something, so the page can keep it from the browser. */
  key(code: string) {
    if (this.startedAt === null || this.busy) return false;
    const page = Math.max(1, this.viewRows - 2);
    switch (code) {
      case "ArrowDown":
        this.scrollBy(1);
        return true;
      case "ArrowUp":
        this.scrollBy(-1);
        return true;
      case "PageDown":
      case "Space":
        this.scrollBy(page);
        return true;
      case "PageUp":
        this.scrollBy(-page);
        return true;
      case "Home":
        this.scrollBy(-Infinity);
        return true;
      case "End":
        this.scrollBy(Infinity);
        return true;
    }
    return false;
  }

  tick(now: number) {
    if (this.startedAt === null) return;
    const e = (now - this.startedAt) / 1000;
    const state =
      e < T_VIEW
        ? `boot:${this.bootLines(e).join("|")}:${Math.floor(e * 3) % 2}`
        : `view:${this.scroll}:${this.hover}`;
    if (state === this.painted) return;
    this.painted = state;

    const { ctx } = this;
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);
    ctx.font = `${this.fontPx}px ${this.family}`;
    ctx.textBaseline = "top";
    if (e < T_VIEW) this.drawBoot(e);
    else this.drawView();
    this.onDraw();
  }

  private layout() {
    const { ctx } = this;
    ctx.font = `100px ${this.family}`;
    const advance = ctx.measureText("M").width / 100;
    this.cw = (W - this.padX * 2) / this.cols;
    this.fontPx = this.cw / advance;
    this.lh = Math.round(this.fontPx * 1.02);
    this.rows = Math.floor((H - this.padY * 2) / this.lh);
    this.doc = this.build();
    this.scroll = Math.min(this.scroll, this.maxScroll);
    this.painted = "";
  }

  private build() {
    const c = this.cols;
    const wide = c >= 56;
    const lines: Line[] = [];
    this.marks.clear();
    const heading = (text: string) => {
      if (lines.length) lines.push([]);
      lines.push([{ col: 1, text: text.toUpperCase(), tone: 2 }], "rule");
    };

    for (const section of this.content.sections) {
      heading(section.heading);
      // A logo stands two rows tall beside the entry, so every entry in the section steps right.
      const inset = section.entries.some((e) => e.logo) ? Math.ceil((this.lh * 2) / this.cw) + 1 : 0;
      const left = 1 + inset;
      const width = c - 2 - inset;
      section.entries.forEach((entry, i) => {
        if (i) lines.push([]);
        if (entry.logo) this.marks.set(lines.length, entry.logo);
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

    if (this.content.links.length) {
      heading("Contact");
      for (const link of this.content.links) {
        lines.push([
          { col: 1, text: link.label, tone: 1, href: link.href },
          { col: 11, text: pretty(link.href).slice(0, c - 12), tone: 0, href: link.href },
        ]);
      }
    }
    return lines;
  }

  /** One character per cell, so ligatures and stray glyph widths cannot break the grid. */
  private cells(col: number, row: number, text: string) {
    const y = this.padY + row * this.lh;
    for (let i = 0; i < text.length; i++) {
      if (text[i] !== " ") this.ctx.fillText(text[i], this.padX + (col + i) * this.cw, y);
    }
  }

  private text(col: number, row: number, text: string, tone: Tone) {
    const { ctx } = this;
    ctx.fillStyle = INK[tone];
    ctx.shadowColor = GLOW[tone];
    ctx.shadowBlur = this.fontPx * 0.32;
    this.cells(col, row, text);
  }

  /** The logo as a flat shape in the brightest ink, like everything else on the tube. */
  private stamp(src: string, size: number) {
    const img = this.images.get(src);
    if (!img || !img.complete || !img.naturalWidth) return null;
    const key = `${src}@${size}`;
    let c = this.stamps.get(key);
    if (!c) {
      c = document.createElement("canvas");
      c.width = c.height = size;
      const g = c.getContext("2d")!;
      const k = Math.min(size / img.naturalWidth, size / img.naturalHeight);
      const w = img.naturalWidth * k;
      const h = img.naturalHeight * k;
      g.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
      g.globalCompositeOperation = "source-in";
      g.fillStyle = INK[2];
      g.fillRect(0, 0, size, size);
      this.stamps.set(key, c);
    }
    return c;
  }

  private bar(row: number, left: string, right: string) {
    const { ctx } = this;
    ctx.shadowColor = GLOW[1];
    ctx.shadowBlur = this.fontPx * 0.3;
    ctx.fillStyle = INK[1];
    ctx.fillRect(this.padX, this.padY + row * this.lh, this.cw * this.cols, this.lh);
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#000";
    this.cells(1, row, left);
    this.cells(this.cols - 1 - right.length, row, right);
  }

  private bootLines(e: number) {
    const initials = this.content.name
      .split(/\s+/)
      .map((w) => w[0])
      .join("")
      .toUpperCase();
    const out: string[] = [];
    if (e >= T.post) out.push(`${initials}-BIOS 4.51  (C) 1994`);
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

  private drawBoot(e: number) {
    const lines = this.bootLines(e);
    lines.forEach((line, row) => this.text(0, row, line, 1));
    if (e >= T.prompt && Math.floor(e * 3) % 2 === 0) {
      const last = lines[lines.length - 1];
      this.text(last.length, lines.length - 1, "_", 2);
    }
  }

  private drawView() {
    const { ctx } = this;
    const name = this.content.name.toUpperCase();
    this.bar(0, name, this.cols >= 56 ? "EXPERIENCE.TXT" : "");

    const first = this.scroll;
    const visible = this.doc.slice(first, first + this.viewRows);
    visible.forEach((line, i) => {
      const row = i + 2;
      if (line === "rule") {
        ctx.shadowBlur = 0;
        ctx.fillStyle = INK[0];
        ctx.fillRect(
          this.padX + this.cw,
          this.padY + (row + 0.42) * this.lh,
          this.cw * (this.cols - 2),
          Math.max(2, this.lh * 0.05),
        );
        return;
      }
      const lit = first + i === this.hover;
      for (const span of line) this.text(span.col, row, span.text, lit ? 2 : span.tone);
      if (lit) {
        // Underline the link the pointer is on, from its first character to its last.
        const last = line[line.length - 1];
        ctx.fillRect(
          this.padX + line[0].col * this.cw,
          this.padY + (row + 0.9) * this.lh,
          (last.col + last.text.length - line[0].col) * this.cw,
          Math.max(2, this.lh * 0.06),
        );
      }
    });

    // Logos span two rows, so one whose title has just scrolled off is still half in view.
    const size = Math.round(this.lh * 1.8);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, this.padY + 2 * this.lh, W, this.viewRows * this.lh);
    ctx.clip();
    ctx.shadowColor = GLOW[2];
    ctx.shadowBlur = this.fontPx * 0.32;
    for (let j = first - 1; j < first + this.viewRows; j++) {
      const src = this.marks.get(j);
      const mark = src && this.stamp(src, size);
      if (!mark) continue;
      const y = this.padY + (j - first + 2) * this.lh + (this.lh * 2 - size) / 2;
      ctx.drawImage(mark, this.padX + this.cw, y - this.lh * 0.08);
    }
    ctx.restore();

    const row = this.rows - 1;
    const scrolls = this.maxScroll > 0;
    const hint = this.touch
      ? scrolls
        ? "drag: scroll   tap outside: back"
        : "tap outside: back"
      : scrolls
        ? "up/down: scroll   esc: back"
        : "esc: back";
    this.text(1, row, hint, 0);
    if (scrolls) {
      const last = Math.min(this.doc.length, first + this.viewRows);
      const where = `${first + 1}-${last}/${this.doc.length}`;
      this.text(this.cols - 1 - where.length, row, where, 0);
    }
  }
}
