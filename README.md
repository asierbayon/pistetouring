# Pistentouren-Atlas CH

Open dataset of uphill skiing on piste (Pistentouren) at Swiss ski resorts. There is no national register of these rules. Each resort sets them, and they change by season. This repository records only what a cited page says.

The dataset is not a safety service. Piste preparation, winch cables, and avalanche control make closed slopes dangerous. Read the resort's current notice before you go.

## Data model

One YAML file per resort lives in `data/resorts/{id}.yaml`. The JSON Schema is `schema/resort.schema.json`. A record contains:

| Field | Meaning |
| --- | --- |
| `id` | Stable slug, same as the file name. |
| `name` | Name used by the resort or the cited map source. |
| `canton` | Two-letter Swiss canton code. |
| `website` | Official site, or `null` if none was opened. |
| `coordinates` | `lat`, `lon`, `source_url`, `source_note`, and `license` (`ODbL` or `other`). |
| `allowed` | `yes`, `no`, `restricted`, or `unknown`. |
| `allowed_summary` | What the source says about permission. `null` when `allowed` is `unknown`. |
| `allowed_hours` | Hours the source states, or `null`. |
| `fee` | `free`, `ticket`, or `unknown`. |
| `fee_summary` | What the source says about payment. `null` when `fee` is `unknown`. |
| `tour_nights` | Dated or weekly evening openings the source actually publishes. |
| `osm_site_relation_id` | OpenStreetMap `site=piste` relation, or `null`. |
| `sources` | Every page used, with `url`, `title`, `accessed`, and `supports`. |
| `notes` | Gaps, conflicts, and season labels. Required. |
| `last_verified` | A date on which a cited page was opened. |

`sources[].supports` uses `name`, `canton`, `coordinates`, `allowed`, `hours`, `fee`, and `tour_nights`.

`allowed: restricted` means the cited page limits where or when uphill travel may happen (a named piste, a time window, or an evening exception). It is not a guess that other pistes are closed.

`unknown` means the pages opened for that resort do not state the fact. National guidance is not copied onto a resort as if the resort had published it.

A tour night needs a `date` or a `weekday`, plus the `source_url` of a page that supports `tour_nights`. Hours and season bounds stay `null` when the page does not give them.

Ascent lines are not written by hand and are not stored in the YAML. `osm_site_relation_id` is the link to OpenStreetMap ways tagged `piste:type=skitour`. Those geometries stay in their own file so the ODbL part is separate from the CC BY 4.0 facts.

## Validate and build

Node.js 22 or newer:

```sh
npm ci
npm test
npm run validate
npm run build
```

`npm test` checks that a resort without `sources` fails the schema, that the iCal feed keeps only tour nights with a source URL and a date or weekday, and that a second build matches the first. `npm run validate` checks every file in `data/resorts/`.

`npm run build` writes:

- `docs/data/resorts.json` — resort records
- `docs/data/resorts.geojson` — one point per resort, with `coordinate_license` on each feature
- `docs/data/ascent-routes.geojson` — OpenStreetMap `piste:type=skitour` lines (ODbL)
- `docs/data/tour-nights.ics` — sourced tour nights only
- `docs/data/stats.json` — counts
- `docs/data/atlas.js` — the same data for the static page, including when the page is opened without a server

CI runs the build and fails if those files differ from the commit.

The Overpass extract used for ascent lines is `data/overpass/sites-and-skitour.json`, retrieved with `data/overpass/sites-and-skitour.overpassql`. `node scripts/fetch-overpass.js` repeats that single query with a timeout and a User-Agent naming this project. If the cache is missing, the route file is empty. Lines are never drawn by hand. A line is linked to a resort only when the way is a member of that resort's `osm_site_relation_id`, not because it is nearby.

## Contributing a correction

Open a pull request or a data-correction issue. Include all four of these:

1. Resort name and id.
2. Field to change.
3. Corrected value.
4. Source URL of the resort, lift company, canton, or destination organisation page that states it.

Do not add a rule, hour, fee, date, or coordinate that the page does not state. Leave the field `unknown` and explain the gap in `notes`. A magazine roundup can be cited only for a sentence it actually contains. Prefer the resort's own page.

## Licensing

- Code: [MIT](LICENSE).
- Compiled resort facts: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See [DATA_LICENSE.md](DATA_LICENSE.md).
- OpenStreetMap coordinates and `piste:type=skitour` geometries: © OpenStreetMap contributors, [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). They are not under CC BY 4.0.

## National context

This is context for readers, not a per-resort rule.

[Seilbahnen Schweiz, with the Swiss Alpine Club and the BFU](https://www.seilbahnen.org/themen/regeln-sport/skitourengehen-pisten), say that uphill travel on Swiss pistes is generally not allowed outside lift operating hours, and that during operating hours people go uphill at the edge, in single file, while downhill traffic has priority. Resorts may prohibit touring, define a route, or charge a fee. The same page was opened on 2026-11-28. [Dein Skigebiet](https://deinskigebiet.ch/magazin/pistentouren-regeln/) (18 August 2026) and the [German Alpine Club country overview](https://www.alpenverein.de/artikel/skitouren-auf-pisten-international_541eb00a-b52d-4894-ab1d-19100ce51223) describe that national picture and explicitly say there is no central resort-by-resort register. Those articles are not used here as a resort's own `allowed` value.

## Kurzfassung (Deutsch)

Der Pistentouren-Atlas CH sammelt Regeln zum Aufsteigen auf Pisten in Schweizer Skigebieten: ob es erlaubt, eingeschränkt oder untersagt ist, zu welchen Zeiten, ob eine Tourennacht publiziert ist und ob ein Ticket nötig ist. Jede konkrete Angabe hat eine Quellen-URL. Steht die Aussage nicht auf einer Seite des Skigebiets, der Bergbahn, des Kantons oder einer Destinationsorganisation, bleibt das Feld `unknown`. Die Aufstiegslinien stammen aus OpenStreetMap (`piste:type=skitour`) und unterstehen der ODbL; für diese Geometrien gilt nicht CC BY 4.0. Korrekturen sind Pull Requests oder Issues mit Skigebiet, Feld, korrigiertem Wert und Quellenlink. Die nationalen Hinweise von Seilbahnen Schweiz, SAC und BFU sind Kontext und ersetzen keine gebietseigene Regel. Das Abendprogramm von La Gruyère Tourisme ist auf der Seite als «Programm für Winter 2025/2026» bezeichnet und war am 2026-11-28 noch online; es ist kein veröffentlichter Kalender für 2026/27. Die Karte filtert nach Erlaubnis, Tourenabend und Gebühr und zeigt unbekannte Gebiete, bis man sie abwählt.

## Coverage and limits

`docs/data/stats.json` is the count to trust after a build. On 2026-11-28 it reports 73 resorts: `allowed` is `restricted` for 20, `no` for 1, `yes` for 0, and `unknown` for 52. Nineteen resorts have at least one sourced tour night. One resort states that its published tour piste is free. No opened page stated a mandatory ticket, so `fee` is `unknown` for the other 72. Four resorts have at least one linked ascent line (6 lines in total). The route file holds 495 OpenStreetMap `piste:type=skitour` features; the rest have an empty `resort_ids` list.

Cantons in the sample: Valais, Bern, Fribourg, Vaud, Uri, Schwyz, Obwalden, Nidwalden, Lucerne, Glarus, St. Gallen, Appenzell Innerrhoden, Graubünden, and Ticino. No Neuchâtel or Jura area had a `site=piste` centre that this extract placed confidently in that canton. Sainte-Croix / Les Rasses is in Vaud.

Limits that are easy to miss:

- `unknown` is a gap, not a permission and not a ban. National guidance was not copied onto those resorts.
- `restricted` means the cited page names a piste, a time window, or an evening exception. It does not mean every other piste was checked.
- La Gruyère Tourisme labels its evening list "Programm für Winter 2025/2026". The page was still online on 2026-11-28 and does not publish 2026/27 dates. Charmey's own FAQ, opened the same day, forbids piste ascent by day and by night, so those Charmey evenings are not stored.
- Anzère publishes Wednesdays 16:00–22:00 from 23 December 2026 through 17 March 2027. Arosa Lenzerheide publishes Tuesdays from 16:00, listed as five hours, from 22 December 2026 through 2 March 2027, and says that piste is free. Other weekday nights have no season start or end. The calendar anchors such a night to the first matching weekday on or after `last_verified`. That anchor is not an announced opening, and the feed has no `UNTIL` when the page gives no end date.
- Braunwald names selected evenings on pistes 1 and 9, 19:00–21:30, without listing the dates, so it has no calendar event.
- The Villars-Gryon-Diablerets page says pistes are closed outside operating hours and has a night-tour heading. The text retrieved on 2026-11-28 had no weekday or clock time, so Villars stays `unknown` and has no tour night.
- The 2026-11-28 `site=piste` extract has no relation for several large areas, including Zermatt, Verbier, Andermatt, Adelboden, Villars, and Disentis. Those records use a Nominatim place or station centroid and are not linked to ascent lines. A line is never attached by proximity.
- The Silvretta Arena Ischgl/Samnaun `site=piste` centre from that extract falls in Tyrol, so it is not used as a Swiss coordinate and its ways are not linked to Samnaun.
- Coordinates are map centres from that day, not surveyed piste entrances. Rules change every season. This is not a live piste report.

## Site

The site in `docs/` is static: no server, no database, no account. Open `docs/index.html` directly, or from the repository root run `python3 -m http.server` and open `/docs/`. Resort data is in `docs/data/atlas.js`, so the page does not need a backend. Map tiles load from OpenStreetMap and need a network connection.

The map filters by allowed status, whether a sourced tour night exists, and fee (`free`, `ticket`, `unknown`). All filters start selected, so unknown resorts stay visible. Clearing every box shows an empty state. Choosing a resort opens its fields, sources, and last-verified date, and draws linked ascent lines. Leaflet 1.9.4 is vendored in `docs/vendor/leaflet/` under the BSD 2-Clause license.

GitHub Pages is not enabled on this repository. The token available here cannot create the Pages site (the API returned HTTP 403). To publish it: Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch `main`, folder `/docs`. After that save, GitHub serves the site at `https://asierbayon.github.io/pistetouring/`.

On Vercel, set the project root directory to `docs`, with no build command and no install command.
