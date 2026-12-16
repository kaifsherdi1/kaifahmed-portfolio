# Portfolio: Kaif Ahmed Sherdi

A static site: a 3D stage that turns through eight stops. The figures on it are drawn with one dot per application; gold ones progressed.

    npm install
    npm run dev       # work on it
    npm run build     # make dist/, ready for any static host
    npm run check     # after a build: are the numbers right, did anything internal leak?

## Changing things

- **Text:** `src/content.ts`. All of it is there.
- **Roles:** add lines to `data/roles.source.txt` (title, client, city, function, applications, progressed), then `npm run data`.
  The totals, the drawer, the maps and the number of dots all follow. Leave out requisition codes, statuses and your clients' customers.
  `data/` holds per-role counts and the list of internal words `npm run check` looks for, so git ignores it and it never reaches the site. Keep your own backup.
- **3D words:** the word and how it arrives and leaves are in `STYLES` in `src/scene/type.ts`. A new word also goes in `scripts/build-glyphs.mjs`, then `npm run glyphs`.
- **Tags around the stage:** `tags` of each stop in `src/content.ts`.
- **Websites in the browser windows:** `sites` of the developer stop in `src/content.ts` (two of them), pictures in `public/sites` at 1344 x 640.
- **Logo card:** `logo` of a stop in `src/content.ts`, picture in `public`.
- **Yellow marker in a headline:** put the word between `*stars*`.
- **Black or white room:** `LIGHT` in `src/scene/world.ts`.
- **New city:** if it should get a column on the map, add its position to `CITY` in `scripts/build-formations.mjs`.
- **Resume:** save it as `public/kaif-sherdi-resume.pdf` and the download links appear.
- **Address:** once the site has one, set `site` in `src/content.ts` so shared links show a preview image.
- **Photo:** `scripts/cutout.py` cuts the photo out into `public/portrait.webp` (shown on the stage) and `assets/portrait.png` (tones for the dots), then run `npm run data`. The outline in it is traced for this one photo.

## Where things are

- `src/render.ts` turns the text into HTML at build time, so the page also works without JavaScript or 3D.
- `src/scene/` is the stage (three.js): room, turntable, letters, tags, dots.
- `src/ui/` is the scrolling (Lenis), the text animation (GSAP) and the roles drawer.

Fonts: Anybody, Instrument Sans and Martian Mono (SIL Open Font License). Country borders: Natural Earth (public domain), India viewpoint.
