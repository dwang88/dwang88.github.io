/**
 * A 101-key layout, the kind that shipped with PCs before the Windows key.
 * Positions are in key units (1u = 19.05 mm), measured from the top-left
 * corner of the Esc key.
 */

export const U = 1.905;
export const COLS = 23;
export const ROWS = 6.5;

export type Tone = "pearl" | "pebble";

export interface KeyDef {
  /** KeyboardEvent.code, so the model follows the real keyboard. */
  code: string;
  x: number;
  y: number;
  w: number;
  h: number;
  tone: Tone;
  /** Lines of legend, top to bottom. */
  legend: string[];
  /** Legend style: big letter, stacked pair, or small word. */
  kind: "alpha" | "pair" | "word" | "none";
  /** Index of the sculpted row, 0 at the function row. */
  row: number;
}

const keys: KeyDef[] = [];

function add(
  code: string,
  x: number,
  y: number,
  legend: string | string[],
  o: Partial<Pick<KeyDef, "w" | "h" | "tone" | "kind">> = {},
) {
  const lines = Array.isArray(legend) ? legend : [legend];
  const row = Math.max(0, Math.round(y - 0.5));
  keys.push({
    code,
    x,
    y,
    w: o.w ?? 1,
    h: o.h ?? 1,
    tone: o.tone ?? "pearl",
    legend: lines,
    kind: o.kind ?? (lines.length > 1 ? "pair" : "alpha"),
    row,
  });
}

const word = (tone: Tone = "pebble", w = 1, h = 1) => ({ kind: "word" as const, tone, w, h });

// Function row
add("Escape", 0, 0, "Esc", word());
["F1", "F2", "F3", "F4"].forEach((f, i) => add(f, 2 + i, 0, f, word("pearl")));
["F5", "F6", "F7", "F8"].forEach((f, i) => add(f, 6.5 + i, 0, f, word("pebble")));
["F9", "F10", "F11", "F12"].forEach((f, i) => add(f, 11 + i, 0, f, word("pearl")));
add("PrintScreen", 15.5, 0, ["Print", "Screen"], word());
add("ScrollLock", 16.5, 0, ["Scroll", "Lock"], word());
add("Pause", 17.5, 0, ["Pause", "Break"], word());

// Number row
const numbers: [string, string, string][] = [
  ["Backquote", "~", "`"],
  ["Digit1", "!", "1"],
  ["Digit2", "@", "2"],
  ["Digit3", "#", "3"],
  ["Digit4", "$", "4"],
  ["Digit5", "%", "5"],
  ["Digit6", "^", "6"],
  ["Digit7", "&", "7"],
  ["Digit8", "*", "8"],
  ["Digit9", "(", "9"],
  ["Digit0", ")", "0"],
  ["Minus", "_", "-"],
  ["Equal", "+", "="],
];
numbers.forEach(([code, hi, lo], i) => add(code, i, 1.5, [hi, lo]));
add("Backspace", 13, 1.5, "Backspace", word("pebble", 2));

// QWERTY row
add("Tab", 0, 2.5, "Tab", word("pebble", 1.5));
"QWERTYUIOP".split("").forEach((c, i) => add(`Key${c}`, 1.5 + i, 2.5, c));
add("BracketLeft", 11.5, 2.5, ["{", "["]);
add("BracketRight", 12.5, 2.5, ["}", "]"]);
add("Backslash", 13.5, 2.5, ["|", "\\"], { w: 1.5 });

// Home row
add("CapsLock", 0, 3.5, "Caps Lock", word("pebble", 1.75));
"ASDFGHJKL".split("").forEach((c, i) => add(`Key${c}`, 1.75 + i, 3.5, c));
add("Semicolon", 10.75, 3.5, [":", ";"]);
add("Quote", 11.75, 3.5, ['"', "'"]);
add("Enter", 12.75, 3.5, "Enter", word("pebble", 2.25));

// Bottom row
add("ShiftLeft", 0, 4.5, "Shift", word("pebble", 2.25));
"ZXCVBNM".split("").forEach((c, i) => add(`Key${c}`, 2.25 + i, 4.5, c));
add("Comma", 9.25, 4.5, ["<", ","]);
add("Period", 10.25, 4.5, [">", "."]);
add("Slash", 11.25, 4.5, ["?", "/"]);
add("ShiftRight", 12.25, 4.5, "Shift", word("pebble", 2.75));

// Space row, with the two blank gaps a 101-key board has
add("ControlLeft", 0, 5.5, "Ctrl", word("pebble", 1.5));
add("AltLeft", 2.5, 5.5, "Alt", word("pebble", 1.5));
add("Space", 4, 5.5, "", { w: 7, kind: "none" });
add("AltRight", 11, 5.5, "Alt", word("pebble", 1.5));
add("ControlRight", 13.5, 5.5, "Ctrl", word("pebble", 1.5));

// Navigation cluster
const NX = 15.5;
add("Insert", NX, 1.5, "Insert", word());
add("Home", NX + 1, 1.5, "Home", word());
add("PageUp", NX + 2, 1.5, ["Page", "Up"], word());
add("Delete", NX, 2.5, "Delete", word());
add("End", NX + 1, 2.5, "End", word());
add("PageDown", NX + 2, 2.5, ["Page", "Down"], word());
add("ArrowUp", NX + 1, 4.5, "\u2191", { tone: "pebble" });
add("ArrowLeft", NX, 5.5, "\u2190", { tone: "pebble" });
add("ArrowDown", NX + 1, 5.5, "\u2193", { tone: "pebble" });
add("ArrowRight", NX + 2, 5.5, "\u2192", { tone: "pebble" });

// Number pad
const PX = 19;
add("NumLock", PX, 1.5, ["Num", "Lock"], word());
add("NumpadDivide", PX + 1, 1.5, "/", { tone: "pebble" });
add("NumpadMultiply", PX + 2, 1.5, "*", { tone: "pebble" });
add("NumpadSubtract", PX + 3, 1.5, "-", { tone: "pebble" });
[
  ["Numpad7", "7"],
  ["Numpad8", "8"],
  ["Numpad9", "9"],
].forEach(([c, l], i) => add(c, PX + i, 2.5, l));
add("NumpadAdd", PX + 3, 2.5, "+", { tone: "pebble", h: 2 });
[
  ["Numpad4", "4"],
  ["Numpad5", "5"],
  ["Numpad6", "6"],
].forEach(([c, l], i) => add(c, PX + i, 3.5, l));
[
  ["Numpad1", "1"],
  ["Numpad2", "2"],
  ["Numpad3", "3"],
].forEach(([c, l], i) => add(c, PX + i, 4.5, l));
add("NumpadEnter", PX + 3, 4.5, "Enter", word("pebble", 1, 2));
add("Numpad0", PX, 5.5, "0", { w: 2 });
add("NumpadDecimal", PX + 2, 5.5, ".");

export const KEYS: readonly KeyDef[] = keys;

/**
 * Parts of the key well with no key in them. They are filled level with the
 * case so each block of keys sits in its own recess.
 */
export const FILLERS: readonly [x: number, y: number, w: number, h: number][] = [
  [1, 0, 1, 1],
  [6, 0, 0.5, 1],
  [10.5, 0, 0.5, 1],
  [0, 1, 23, 0.5],
  [15, 0, 0.5, 1],
  [18.5, 0, 0.5, 1],
  [15, 1.5, 0.5, 5],
  [18.5, 1.5, 0.5, 5],
  [19, 0, 4, 1],
  [15.5, 3.5, 3, 1],
  [15.5, 4.5, 1, 1],
  [17.5, 4.5, 1, 1],
  [1.5, 5.5, 1, 1],
  [12.5, 5.5, 1, 1],
];
