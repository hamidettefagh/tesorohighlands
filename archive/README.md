# Archive

Pages and events that had their season on the site. The folder is in the repo and not on
the website (`.vercelignore`), so nothing in it is reachable or loaded.

## 2026-holidays (put away Dec 31, 2026)

The Holidays page, the holiday lights map, their pictures and share cards, and the card
that led to them from Home. While they are away, `/holidays` and `/lights` lead to
`/events` (`vercel.json`). The map's server half stays in `api/lights.js`: it opens and
closes by date, the pinned houses expire at midnight after New Year's Day, and
`scripts/lights.test.mjs` keeps testing it.

To bring them back for a new season:

1. Move `holidays.html`, `lights.html`, `og-holidays.jpg` and `og-lights.jpg` to the top
   folder, and `img/` to `img/holidays/`.
2. Go through `holidays.html` for the new winter: the year in its title, every date, price
   and link.
3. `nav.js`: set `HOLIDAYS` to the new season's dates.
4. `home-card.html`: put the card back on Home, where its first lines say.
5. `vercel.json`: take out the two redirects, and make the `/treats` noindex rule
   `/(treats|lights)` again.
6. `about.html`, "Your privacy": say again that a pinned house is kept without a name.
7. `sitemap.xml`: add `/holidays`, then follow "A new page is invisible to search
   engines" in `CONTRIBUTING.md`.
8. Raise `nav.js?v=` on every page, these two included, and add a line to `updates.json`.

## 2026-events (put away Dec 31, 2026)

Neighborhood events and neighbor tips whose dates have passed, as they were listed, with
two of their flyers (their paths in the file are from when they sat in `/img`). Useful as
a start for the same event next year.
