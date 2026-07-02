# BrickPartsChecklist

A single-page tool for checking a LEGO® set's parts, piece by piece, against a bag
of loose bricks. Enter a set number, and it pulls the complete parts inventory
(including minifig parts) from [Rebrickable](https://rebrickable.com), then lists
each part with its photo, number, name, color, and quantity. As you sort through
your bricks, use the **+ / −** buttons to track how many of each you own; the tool
keeps a running count of what you have and what's still missing.

It's a single `index.html` file with no build step and no backend — open it locally
in a browser, or host it as a static page. All your progress is saved in your
browser and can be exported/imported to move between sets or machines.

## Features

- **Set lookup** by number, with or without the inventory suffix (`75192` or
  `75192-1` both work).
- **Photo-based checklist** — part image, number, name, color, element id, needed
  quantity, owned count, and missing count per line.
- **+ / − buttons** and a typeable count for each part; rows turn green when
  complete.
- **Separate sections** for Required parts, Minifig parts, and Spare parts. Spares
  are tracked but never counted toward set completeness.
- **Sorting** within each section by part number or by color (color grouping mirrors
  how LEGO instruction booklets list parts).
- **Running totals** for owned vs. needed and total missing (excluding spares).
- **Auto-save** to the browser — close the page and reopen; your progress is still
  there.
- **Export** your progress as JSON (re-importable for an exact restore) or CSV (for
  spreadsheets); **import** a JSON export to resume a set.
- **Local cache** of a fetched inventory so re-opening a set doesn't re-hit the API;
  a **↻ Refresh** button re-fetches while preserving your counts.
- **Hide completed** toggle to shrink the list as you work through a bag.

## Usage

1. Open `index.html` in a web browser.
2. Get a free Rebrickable API key: create a free account at
   [rebrickable.com](https://rebrickable.com), then go to **Account → Settings →
   API**. Paste it into the key field (it's remembered in your browser afterward).
3. Enter a set number and click **Load Set**.
4. Work through your bricks, tapping **+ / −** as you find each part.
5. Use **Export JSON** to save your progress, or to hand a set off between machines.

Working on more than one set? Export the current set's progress, then load the new
one. To return to an earlier set, export whatever you're on, then import the saved
set back in.

## Working with the Rebrickable API

This tool talks only to Rebrickable's documented public API — no scraping.

- **API key:** A free account can generate a key from its profile settings. The key
  authenticates every request via an `Authorization: key <API_KEY>` header. The key
  is entered in the page at runtime and stored only in your browser's local storage;
  it is never hardcoded or committed.
- **Endpoint:** Parts come from
  `GET /api/v3/lego/sets/{set_num}/parts/`, called with `inc_part_details=1`
  (for names and part image URLs), `inc_minifig_parts=1` (minifig parts are omitted
  by default), and `page_size=1000`. Results are paginated; the tool follows the
  `next` cursor to completion.
- **Set metadata** (name, year, total part count, set image) comes from
  `GET /api/v3/lego/sets/{set_num}/` for the header.
- **Rate limits:** Roughly one request/second. This tool makes only a couple of
  calls per set and backs off automatically on HTTP 429.

### Data handling notes

These are inventory quirks the tool accounts for:

- **Duplicate rows** — the same part can appear on multiple rows in one set's
  response (split quantities, or separated by the spare flag). Rows are aggregated by
  `(part number, color id, section)` and their quantities summed.
- **Part identity is part number + color** — the same mold in a different color is a
  separate line to check off. Printed/patterned variants usually carry distinct part
  numbers.
- **Spare parts** are kept in their own section and excluded from completeness totals.
- **Minifig parts** are only returned when explicitly requested, and are listed in
  their own section.
- **Element id** (the number printed under a part in the instructions) can be missing
  for some parts, so it's shown for convenience only and never used as an identity key.

## Development

The app logic lives inline in `index.html`. A smoke test extracts that script and
checks set-number normalization, CSV escaping, duplicate-row aggregation, and
sorting:

```
node --test
```

## Notes

LEGO® is a trademark of the LEGO Group, which does not sponsor, authorize, or endorse
this project. Part and set data is provided by Rebrickable under its terms of use.
