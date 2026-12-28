import { VT323 } from "next/font/google";

/**
 * Terminal face drawn on the computer's screen. It is only ever painted onto
 * a canvas, so the page loads it on demand rather than preloading it.
 */
export const screenFont = VT323({
  weight: "400",
  subsets: ["latin"],
  preload: false,
});
