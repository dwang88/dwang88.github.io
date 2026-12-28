"use client";

import { Component, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { content } from "@/lib/content";
import styles from "./Portfolio.module.css";

import Scene from "./scene/Scene";

/** False while the page is rendered on the server and during hydration, true from then on. */
const useMounted = () =>
  useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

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

/** If WebGL is missing or the scene throws, the page falls back to plain text. */
class SceneBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function Portfolio({ screenFont }: { screenFont: string }) {
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const dark = useMedia("(prefers-color-scheme: dark)");
  const reducedMotion = useMedia("(prefers-reduced-motion: reduce)");
  // The scene's code is fetched alongside the page's own, but it can only draw in the browser.
  const mounted = useMounted();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || failed) return;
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
  }, [open, failed]);

  return (
    <main className={styles.root} data-open={open} data-ready={ready} data-failed={failed}>
      <div className={styles.stage} aria-hidden="true">
        <SceneBoundary onError={() => setFailed(true)}>
          {mounted && (
            <Scene
              content={content}
              open={open}
              dark={dark}
              reducedMotion={reducedMotion}
              screenFont={screenFont}
              onOpenChange={setOpen}
              onReady={() => setReady(true)}
            />
          )}
        </SceneBoundary>
      </div>

      <button
        type="button"
        className={styles.hint}
        inert={open}
        onClick={(e) => {
          e.currentTarget.blur();
          setOpen(true);
        }}
      >
        <span className={styles.forKeys}>
          press <kbd className={styles.key}>enter</kbd>
        </span>
        <span className={styles.forTouch}>tap the computer</span>
      </button>

      <button type="button" className={styles.back} inert={!open} onClick={() => setOpen(false)}>
        <span className={styles.forKeys}>
          <kbd className={styles.key}>esc</kbd> back
        </span>
        <span className={styles.forTouch}>back</span>
      </button>

      {/* The same list the computer shows, for screen readers, search engines and browsers without WebGL. */}
      <div className={styles.plain}>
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
