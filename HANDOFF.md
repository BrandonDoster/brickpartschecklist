# Handoff: LEGO Set Parts Checklist Tool (Rebrickable)

## Objective

Build a tool that takes a LEGO set number, pulls the set's **complete parts inventory**
from the Rebrickable API, and produces a check-off list so the user can verify, piece by
piece, that they have everything. Language and stack are left to your discretion — this
brief covers only the API, the data gotchas, and the required behaviors.

---

## API access

- **No paid plan required.** A free Rebrickable account can generate an API key from its
  profile settings page. The Pro plan only affects the user's *own collection* storage
  quotas and backups — irrelevant here, since this tool reads catalog data.
- Per Rebrickable's Terms of Service, the API **may be used for any purpose, including
  commercial**.

### Authentication
Every request must carry the API key, in either form:

- Header: `Authorization: key <API_KEY>`
- Query param: `?key=<API_KEY>`

**Do not hardcode the key.** Read it from an environment variable or config file.

### Base URL
`https://rebrickable.com`

---

## Primary endpoint

```
GET /api/v3/lego/sets/{set_num}/parts/
```

Returns all inventory parts for the set.

### Set number format
`{set_num}` requires the **inventory suffix**, e.g. `75192-1`, not `75192`. Accept user
input with or without the suffix and normalize (append `-1` if absent). Be aware the suffix
denotes the inventory version; a bare set number is not a valid path segment.

### Useful query parameters
- `inc_part_details=1` — include expanded part fields (name, category, part image URL, etc.).
- `inc_minifig_parts=1` — **include minifig parts**. Omitted by default; without this you
  will silently under-count.
- `inc_color_details=0` — collapse color objects to reduce response size (optional).
- `page_size=1000` — results are paginated; default page size is 100, max is 1000. Most
  sets return in a single page at 1000.
- `page` — page cursor for anything that exceeds one page.

### List response shape
List endpoints return a paged envelope with `count`, `next`, `previous`, and `results`.
Follow `next` until null to be safe rather than assuming a single page.

**Verify exact field names against the live v3 Swagger docs** (`/api/v3/swagger/`, testable
with your key) before relying on them. The per-part fields you'll care about are expected to
include: the part number, part name, color (id + name), quantity, a spare flag, an element
id, and — with `inc_part_details=1` — a part image URL. Treat the exact JSON keys as
to-be-confirmed rather than assumed.

---

## Supporting endpoints (optional)

- `GET /api/v3/lego/sets/{set_num}/` — set metadata (name, year, total part count, set
  image). Useful for a header/title on the checklist and as a sanity check against the
  summed quantities.
- `GET /api/v3/lego/colors/` — full color list, if you want to resolve or cache color
  names/ids independently.

---

## Rate limits

- Roughly **one request/second average** for normal accounts, with a small burst allowance.
- This tool makes one (or a few) calls per set, so the limit is a non-issue. Still, add a
  small courtesy delay / basic backoff on `429` if you loop over multiple sets.

---

## Gotchas (handle these explicitly)

1. **Duplicate part entries.** The same part number can appear **multiple times** in one
   set's response — split across separate quantity rows, or separated by the spare flag.
   Do **not** assume one row per part. Group/aggregate by
   `(part_num, color_id, is_spare)` and sum quantities when building the checklist.

2. **Spare parts.** Each part carries a spare flag (the little extras LEGO includes). Keep
   spares in a **separate section** (or excluded) rather than counting them toward
   "do I have the complete set" — otherwise the required count is wrong.

3. **Minifig parts.** Not returned unless `inc_minifig_parts=1` is passed. If the tool is
   meant to confirm *everything* in the box, include them (and consider listing minifig
   parts as their own section).

4. **element_id may be null/missing** for some parts. It's convenient (it's the number
   printed under a part in the instructions) but **not reliable as a primary key**. Use
   `part_num` + `color_id` as the identity for a piece; treat `element_id` as
   display-only / best-effort.

5. **Part identity = part_num + color.** The same mold in a different color is a different
   line item to check off. Printed/pattern variants often carry distinct part numbers, so
   don't collapse by mold alone.

6. **Multiple inventories per set.** A set can have more than one inventory (production or
   regional variants). The endpoint returns the canonical inventory for the given
   `-N` suffix, which is almost always what you want — just be aware the suffix selects it.

---

## Compliance / restrictions

- **Use the documented API endpoints only.** Scraping the website with automation tools is
  prohibited and can get the IP/account banned. The API is the sanctioned path — staying
  within the rate limit is fine.
- **No using Rebrickable content to train AI models** (per ToS).
- **MOC images may not be reused** (not relevant to official-set part lists, noted for
  completeness).
- For **bulk / whole-catalog** needs, the API is the wrong tool — use the bulk downloads
  (below) instead. Per-set lookups are exactly the intended API use, so this tool is in
  bounds.

---

## Alternative data source: bulk CSVs (offline path)

If you'd rather avoid the API and rate limits entirely — or want a zero-network,
fully-local tool — Rebrickable publishes the full catalog as **daily-updated CSVs** on its
Downloads page, explicitly usable for any purpose. Relevant files:

- `sets` — set number → name, year, part count.
- `inventories` — maps a set number to an inventory id (the join key).
- `inventory_parts` — the actual parts: inventory id, part number, color id, quantity,
  spare flag.
- `parts` — part number → name / category.
- `colors` — color id → name / rgb.
- `minifigs` / `inventory_minifigs` — if minifig-level detail is wanted.

The set→parts lookup becomes a local join: `sets` → `inventories` (get inventory id) →
`inventory_parts` (filter by inventory id). Same gotchas apply — spares flag, duplicate
rows, part+color identity. This path trades freshness (daily snapshot) for no auth, no
rate limit, and offline operation. Consider supporting it as a fallback or primary source.

---

## Required tool behaviors (summary)

- Accept a set number with or without the `-1` suffix; normalize it.
- Fetch the full inventory, following pagination to completion.
- Aggregate duplicate rows by `(part_num, color_id, is_spare)`.
- Separate **required parts**, **spares**, and **minifig parts** in the output.
- Show per-line: part number, part name, color, quantity, and (if available) image URL and
  element id.
- Display a set header (name, year, expected total part count) and reconcile the summed
  required quantity against the set's reported total.
- Provide a persistent **check-off state** so progress survives across runs.
- Cache fetched inventories locally to avoid re-hitting the API on re-runs.
- Handle errors cleanly: invalid/unknown set number (404), missing/invalid API key (401/403),
  and rate limiting (429 with backoff).
- Load the API key from environment/config, never hardcoded.
