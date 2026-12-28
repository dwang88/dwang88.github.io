"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { content } from "@/lib/content";
import page from "../Portfolio.module.css";
import styles from "./Vector.module.css";
import { MachineContext } from "./machine";
import { CLOSE_RECT, VIEW } from "./project";

function useMedia(query: string) {
  return useSyncExternalStore(
    (notify) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", notify);
      return () => media.removeEventListener("change", notify);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** How far to enlarge the drawing, and how far to move it, for the monitor to fill the page. */
interface Framing {
  zoom: number;
  y: number;
  compact: boolean;
}

/**
 * The page around the drawn computer: name, links, the Enter and Esc
 * handling, and the move in on the monitor. The drawing itself is passed in
 * ready-made, so none of it has to be built in the browser.
 */
export function VectorPortfolio({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [framing, setFraming] = useState<Framing>({ zoom: 2.9, y: 300, compact: false });
  const stage = useRef<HTMLDivElement>(null);
  const touch = useMedia("(pointer: coarse)");
  const reducedMotion = useMedia("(prefers-reduced-motion: reduce)");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if (e.key === "Escape" && open) {
        setOpen(false);
        return;
      }
      // Enter on a focused link or button should do what that control does.
      const control = (e.target as HTMLElement | null)?.closest?.("a, button, input, textarea, select");
      if (e.key === "Enter" && !open && !control) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // The close view fits the face of the monitor to the page, whatever its shape.
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      const rest = Math.min(w / VIEW.w, h / VIEW.h);
      const close = Math.min((0.96 * w) / CLOSE_RECT.w, (0.95 * h) / CLOSE_RECT.h);
      const zoom = close / rest;
      const faceY = CLOSE_RECT.y + CLOSE_RECT.h / 2 - (VIEW.y + VIEW.h / 2);
      setFraming({ zoom, y: -faceY * rest * zoom, compact: w / h < 0.85 });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // The drawn keys go down with the real ones.
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const caps = new Map<string, Element>();
    el.querySelectorAll("[data-code]").forEach((cap) => caps.set(cap.getAttribute("data-code")!, cap));
    const clear = () => caps.forEach((cap) => cap.removeAttribute("data-down"));
    const down = (e: KeyboardEvent) => caps.get(e.code)?.setAttribute("data-down", "");
    const up = (e: KeyboardEvent) => {
      caps.get(e.code)?.removeAttribute("data-down");
      // macOS swallows the key-up of anything released while Command is held.
      if (e.key === "Meta") clear();
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
    };
  }, []);

  const machine = useMemo(
    () => ({ open, compact: framing.compact, touch, reducedMotion }),
    [open, framing.compact, touch, reducedMotion],
  );

  return (
    <main className={page.root} data-open={open}>
      <div
        ref={stage}
        className={styles.stage}
        data-open={open}
        style={{ "--zoom": framing.zoom, "--zoom-y": `${framing.y}px` } as CSSProperties}
        onClick={(e) => {
          const target = e.target as Element;
          if (!open) {
            if (target.closest("[data-hit]")) setOpen(true);
          } else if (!target.closest('[data-part="monitor"]')) {
            setOpen(false);
          }
        }}
      >
        <MachineContext.Provider value={machine}>{children}</MachineContext.Provider>
      </div>

      <button
        type="button"
        className={page.hint}
        inert={open}
        onClick={(e) => {
          e.currentTarget.blur();
          setOpen(true);
        }}
      >
        <span className={page.forKeys}>
          press <kbd className={page.key}>enter</kbd>
        </span>
        <span className={page.forTouch}>tap the computer</span>
      </button>

      <button type="button" className={page.back} inert={!open} onClick={() => setOpen(false)}>
        <span className={page.forKeys}>
          <kbd className={page.key}>esc</kbd> back
        </span>
        <span className={page.forTouch}>back</span>
      </button>

      {/* The same list the computer shows, for screen readers and search engines. */}
      <div className={page.plain}>
        <h1>{content.name}</h1>
        {content.sections.map((section) => (
          <section key={section.heading}>
            <h2>{section.heading}</h2>
            <ul>
              {section.entries.map((entry) => (
                <li key={`${entry.title}${entry.dates}`}>
                  <strong>{entry.title}</strong>, {entry.subtitle}
                  {entry.location ? `, ${entry.location}` : ""} ({entry.dates}).
                  {entry.note ? ` ${entry.note}` : ""}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
