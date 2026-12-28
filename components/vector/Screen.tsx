"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { linkTarget, type Content } from "@/lib/content";
import styles from "./Vector.module.css";
import { useMachine } from "./machine";
import { PICTURE, num } from "./project";
import { T, T_VIEW, bootLines, buildDoc, grid, initials, type Grid, type Tone } from "./screenText";

const INK = ["#85837c", "#cfcdc5", "#ffffff"];

type Power = "dead" | "on" | "off";
interface Frame {
  /** Boot text so far; null once the viewer has taken over. */
  boot: string[] | null;
  cursor: boolean;
}
const BLANK: Frame = { boot: [], cursor: false };

const n = (v: number) => num(v, 2);

/**
 * One run of text on the character grid. Each word is placed on its own cell
 * and stretched to exactly its share of cells, so the grid holds whatever
 * face the browser ends up drawing with.
 */
function Run({ g, col, row, text, tone, fill }: { g: Grid; col: number; row: number; text: string; tone?: Tone; fill?: string }) {
  const y = n(g.padY + row * g.lh + g.font * 0.8);
  return (
    <>
      {[...text.matchAll(/\S+/g)].map((word) => (
        <text
          key={word.index}
          x={n(g.padX + (col + word.index) * g.cw)}
          y={y}
          textLength={n(word[0].length * g.cw)}
          lengthAdjust="spacingAndGlyphs"
          fill={fill ?? INK[tone ?? 1]}
        >
          {word[0]}
        </text>
      ))}
    </>
  );
}

interface Props {
  content: Content;
  /** CSS font-family of the terminal face. */
  font: string;
}

/** What the tube shows. Drawn in the units of the drawing, inside the glass. */
export function Screen({ content, font }: Props) {
  const { open, compact, touch, reducedMotion } = useMachine();
  const g = useMemo(() => grid(compact), [compact]);
  const doc = useMemo(() => buildDoc(content, g), [content, g]);
  const badge = initials(content.name);

  const [seen, setSeen] = useState(open);
  const [power, setPower] = useState<Power>("dead");
  const [frame, setFrame] = useState<Frame>(BLANK);
  const [scroll, setScroll] = useState(0);
  if (seen !== open) {
    setSeen(open);
    setPower(open ? "on" : power === "dead" ? "dead" : "off");
    if (open) {
      setFrame(BLANK);
      setScroll(0);
    }
  }

  /** Rows left for the list: all but the title, the hint and a blank row beside each. */
  const viewRows = g.rows - 4;
  const maxScroll = Math.max(0, doc.lines.length - viewRows);
  const first = Math.min(scroll, maxScroll);
  const viewing = power === "on" && frame.boot === null;

  // The face is fetched with the page but only decoded on first use; do that now, not on the first boot line.
  useEffect(() => {
    document.fonts?.load(`16px ${font}`).catch(() => {});
  }, [font]);

  // Boot text, timed from the moment the set is switched on.
  useEffect(() => {
    if (power === "off") {
      // The picture stays put while it collapses, then the tube goes dark.
      const timer = setTimeout(() => setPower("dead"), reducedMotion ? 20 : 330);
      return () => clearTimeout(timer);
    }
    if (power !== "on") return;
    const t0 = performance.now();
    let last = "";
    let raf = 0;
    const tick = () => {
      const e = (performance.now() - t0) / 1000;
      if (e >= T_VIEW || reducedMotion) {
        setFrame({ boot: null, cursor: false });
        return;
      }
      const boot = bootLines(e, badge);
      const cursor = e >= T.prompt && Math.floor(e * 3) % 2 === 0;
      const state = `${boot.join("|")}${cursor}`;
      if (state !== last) {
        last = state;
        setFrame({ boot, cursor });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [power, badge, reducedMotion]);

  // Scrolling: keys, wheel and drag all move the list a row at a time.
  const limits = useRef({ viewRows, maxScroll });
  useEffect(() => {
    limits.current = { viewRows, maxScroll };
  }, [viewRows, maxScroll]);

  useEffect(() => {
    if (!viewing) return;
    const by = (rows: number) => setScroll((s) => Math.min(limits.current.maxScroll, Math.max(0, s + rows)));

    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const page = Math.max(1, limits.current.viewRows - 2);
      const moves: Record<string, number> = {
        ArrowDown: 1,
        ArrowUp: -1,
        PageDown: page,
        Space: page,
        PageUp: -page,
        Home: -Infinity,
        End: Infinity,
      };
      if (!(e.code in moves)) return;
      e.preventDefault();
      by(moves[e.code]);
    };

    let wheel = 0;
    const onWheel = (e: WheelEvent) => {
      wheel += e.deltaY;
      const rows = Math.trunc(wheel / 36);
      if (rows) {
        by(rows);
        wheel -= rows * 36;
      }
    };

    let lastY: number | null = null;
    let drag = 0;
    const touchStart = (e: TouchEvent) => {
      lastY = e.touches[0]?.clientY ?? null;
      drag = 0;
    };
    const touchMove = (e: TouchEvent) => {
      if (lastY === null) return;
      const y = e.touches[0].clientY;
      drag += lastY - y;
      lastY = y;
      const rows = Math.trunc(drag / 22);
      if (rows) {
        by(rows);
        drag -= rows * 22;
      }
    };

    window.addEventListener("keydown", key);
    window.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("touchstart", touchStart, { passive: true });
    window.addEventListener("touchmove", touchMove, { passive: true });
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", touchStart);
      window.removeEventListener("touchmove", touchMove);
    };
  }, [viewing]);

  const { w, h } = PICTURE;
  const cx = PICTURE.x + w / 2;
  const cy = PICTURE.y + h / 2;
  const scan = g.lh / 4;
  const scrolls = maxScroll > 0;
  const hint = touch
    ? scrolls
      ? "drag: scroll   tap outside: back"
      : "tap outside: back"
    : scrolls
      ? "up/down: scroll   esc: back"
      : "esc: back";
  const where = `${first + 1}-${Math.min(doc.lines.length, first + viewRows)}/${doc.lines.length}`;
  const stamp = g.lh * 1.8;

  return (
    <g transform={`translate(${n(cx)} ${n(cy)})`} fontFamily={`${font}, ui-monospace, Menlo, monospace`} fontSize={n(g.font)}>
      <defs>
        <radialGradient id="v-raster" gradientUnits="userSpaceOnUse" cx={n(w / 2)} cy={n(h / 2)} r={n(w * 0.62)}>
          <stop offset="0" stopColor="#0e1824" />
          <stop offset="1" stopColor="#05090f" />
        </radialGradient>
        <pattern id="v-scan" width="8" height={n(scan)} patternUnits="userSpaceOnUse">
          <rect width="8" height={n(scan * 0.46)} fill="#000" fillOpacity=".17" />
        </pattern>
        {/* Phosphor glow: a soft bluish copy of the text behind the text itself. */}
        <filter id="v-phosphor" x="-3%" y="-6%" width="106%" height="112%" colorInterpolationFilters="sRGB">
          <feGaussianBlur stdDeviation={n(g.font * 0.14)} result="soft" />
          <feColorMatrix in="soft" type="matrix" values="0.86 0 0 0 0  0 0.92 0 0 0  0 0 1.15 0 0  0 0 0 0.8 0" result="halo" />
          <feMerge>
            <feMergeNode in="halo" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        {/* Logos are stamped flat in the brightest ink, like everything else on the tube. */}
        <filter id="v-stamp" colorInterpolationFilters="sRGB">
          <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1 0" />
        </filter>
        <clipPath id="v-list">
          <rect x="0" y={n(g.padY + 2 * g.lh)} width={n(w)} height={n(viewRows * g.lh)} />
        </clipPath>
      </defs>

      {power !== "dead" && (
        <g className={styles.picture} data-power={power}>
          <g transform={`translate(${n(-w / 2)} ${n(-h / 2)})`}>
            <rect width={n(w)} height={n(h)} fill="url(#v-raster)" />

            <g filter="url(#v-phosphor)" className={styles.type}>
              {frame.boot ? (
                <>
                  {frame.boot.map((text, row) => (
                    <Run key={row} g={g} col={0} row={row} text={text} tone={1} />
                  ))}
                  {frame.cursor && (
                    <Run g={g} col={frame.boot[frame.boot.length - 1].length} row={frame.boot.length - 1} text="_" tone={2} />
                  )}
                </>
              ) : (
                <>
                  <rect x={n(g.padX)} y={n(g.padY)} width={n(g.cw * g.cols)} height={n(g.lh)} fill={INK[1]} />
                  <Run g={g} col={1} row={0} text={content.name.toUpperCase()} fill="#000" />
                  {g.cols >= 56 && <Run g={g} col={g.cols - 15} row={0} text="EXPERIENCE.TXT" fill="#000" />}

                  {doc.lines.slice(first, first + viewRows).map((line, i) => {
                    const row = i + 2;
                    if (line === "rule") {
                      return (
                        <rect
                          key={first + i}
                          x={n(g.padX + g.cw)}
                          y={n(g.padY + (row + 0.42) * g.lh)}
                          width={n(g.cw * (g.cols - 2))}
                          height={n(Math.max(0.4, g.lh * 0.05))}
                          fill={INK[0]}
                        />
                      );
                    }
                    const href = line[0]?.href;
                    const runs = line.map((span) => <Run key={span.col} g={g} col={span.col} row={row} text={span.text} tone={span.tone} />);
                    return href ? (
                      <a
                        key={first + i}
                        href={linkTarget(href)}
                        className={styles.link}
                        tabIndex={-1}
                        {...(href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}
                      >
                        {/* A clear strip behind the words, so the whole row can be clicked. */}
                        <rect x={n(g.padX)} y={n(g.padY + row * g.lh)} width={n(g.cw * g.cols)} height={n(g.lh)} fill="#000" fillOpacity="0" />
                        {runs}
                      </a>
                    ) : (
                      <g key={first + i}>{runs}</g>
                    );
                  })}

                  {/* Logos span two rows, so one whose title has just scrolled off is still half in view. */}
                  <g clipPath="url(#v-list)">
                    {Array.from({ length: viewRows + 1 }, (_, i) => first - 1 + i).map((j) => {
                      const src = doc.marks.get(j);
                      if (!src) return null;
                      return (
                        <image
                          key={j}
                          href={src}
                          x={n(g.padX + g.cw)}
                          y={n(g.padY + (j - first + 2) * g.lh + (g.lh * 2 - stamp) / 2 - g.lh * 0.08)}
                          width={n(stamp)}
                          height={n(stamp)}
                          filter="url(#v-stamp)"
                        />
                      );
                    })}
                  </g>

                  <Run g={g} col={1} row={g.rows - 1} text={hint} tone={0} />
                  {scrolls && <Run g={g} col={g.cols - 1 - where.length} row={g.rows - 1} text={where} tone={0} />}
                </>
              )}
            </g>

            <rect width={n(w)} height={n(h)} fill="url(#v-scan)" pointerEvents="none" />
            <rect className={styles.flash} width={n(w)} height={n(h)} fill="#d9e4ff" />
          </g>
        </g>
      )}
    </g>
  );
}
