# Portfolio

A one-page site: a name, a line of text, a few links, and a 1990s desktop
computer. Press Enter (or click the computer) and it boots, the view moves in
on the monitor, and the screen lists your experience. Esc goes back.

Built with Next.js and React. The computer, keyboard and screen are generated
in code; there are no model or image files.

## Two versions

The same page exists twice, with the computer made two different ways:

| Address | How the computer is made | Trade-off |
| --- | --- | --- |
| `/` | A 3D scene (react-three-fiber) | Follows the pointer a little and has live reflections, but the scene appears a moment after the page, once three.js has loaded |
| `/svg` | One SVG drawing, laid out when the site is built | Arrives as part of the HTML, so it is there at first paint. No 3D library is loaded |

Both read the same `lib/content.ts` and behave the same way. To make the SVG
version the home page, replace the contents of `app/page.tsx` with those of
`app/svg/page.tsx` (and delete `app/svg/` if you no longer want the second
address).

## Run it

```bash
npm run dev     # http://localhost:3000
npm run build   # production build
npm run lint
```

## Change what it says

Everything the site says is in [`lib/content.ts`](lib/content.ts): name,
tagline, links, and the sections the computer lists. Text shown on the
computer's screen should stay plain ASCII, since the terminal font has few
other characters.

## Where things are

| Path | What it holds |
| --- | --- |
| `lib/content.ts` | All the words |
| `app/` | Page shell, fonts, global colours |
| `components/Portfolio.tsx` | Page text, the Enter/Esc handling, plain-text fallback |
| `components/scene/Scene.tsx` | Canvas, lighting, camera moves, input |
| `components/scene/Monitor.tsx`, `SystemUnit.tsx`, `Keyboard.tsx` | The three parts of the computer |
| `components/scene/terminal.ts` | What the screen draws: boot text, then the list |
| `components/scene/crt.ts` | The tube: warm-up, scanlines, reflections |
| `components/scene/geometry.ts`, `textures.ts`, `materials.ts` | Shared shape, texture and plastic helpers |
| `app/svg/page.tsx` | The SVG version's page |
| `components/vector/VectorPortfolio.tsx` | SVG version: page text, Enter/Esc, the move in on the monitor, key presses |
| `components/vector/project.ts` | SVG version: measurements of the machine and the projection that turns them into a drawing |
| `components/vector/Computer.tsx`, `Monitor.tsx`, `SystemUnit.tsx`, `Keyboard.tsx`, `Cable.tsx`, `Ground.tsx` | SVG version: the drawing, part by part |
| `components/vector/Screen.tsx`, `screenText.ts` | SVG version: what the screen shows, as real text |
| `components/vector/Vector.module.css` | SVG version: zoom, lamps, key travel, tube warm-up |

`components/Portfolio.tsx` and everything in `components/scene/` belong to the
3D version; `components/vector/` is the SVG one. The SVG keyboard reuses the
key layout in `components/scene/keyboardLayout.ts`.

The page follows the visitor's light or dark setting. Colours for both are at
the top of `app/globals.css`.
