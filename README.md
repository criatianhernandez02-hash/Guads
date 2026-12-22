# Guads Tacos & Beer: concept website

A concept redesign made by Web Studio to show the owner. It is **not** the restaurant's live site.
Menu and prices were copied from their Toast ordering page on 2026-09-19. The pictures and the
walk-in film are AI-generated, based on photos of the place and its food, and will be replaced with the restaurant's own.

**Labels and claims (2026-12-22, after the legal and access audit).** Every AI picture and film has its own "AI-generated" line
beside it: keep it if a picture is moved or added. The page makes no halal, vegan, "most ordered", pickup-time or rating claim:
those spaces say the owner's own words go there (search the page for `PLACEHOLDER`). The food pictures started from photos
customers posted, and no customer's permission is on file: an open point for the owners. `noindex` stays until a signed client goes live.

## What is in here
| File or folder | What it is |
|---|---|
| `index.html` | The whole page |
| `styles.css` | The look |
| `site.js` | Menu tabs, open-now badge, the walk-in film (plays once on the first scroll), photo pop-ups, the phone film's pause button |
| `hero-dusk-*.webp` | The dusk photo, three sizes (wider screens only) |
| `walkin-poster.webp`, `walkin-loop.mp4` | The phone's first screen: a still, then the video loop |
| `f001.webp` to `f061.webp` | The 61 frames of the walk-in film (desktop only) |
| `menu-*-240.webp` / `menu-*.jpg` | Dish photos: small ones in the list / large ones in the pop-up |
| `anton-*`, `inter-*`, `yellowtail-*` | The three fonts and their licences, kept here so the page loads nothing from Google |
| `tacos-*`, `aggie-taco-*`, `taps-wall.webp`, `guads-logo-160.webp`, `guads-icon.png` | Section photos, logo, tab icon |

Not loaded by the page, kept as full-quality originals: `hero-dusk-1376.jpg`, `walkin-poster.jpg`, `tacos-tray.jpg`,
`tacos-beer.jpg`, `aggie-taco.jpg`, `taps-wall.jpg`, `guads-logo.png`. (`hero-dusk.jpg` is the picture shown when the link is shared.)

Phone weight on 2026-12-22: 784 KB after a full scroll (it was 2,592 KB). When a photo changes, re-make its `.webp` sizes.

No build step and no server code. Any static host can serve this folder as it is.
