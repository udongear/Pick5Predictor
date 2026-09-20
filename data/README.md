# Emerald Downs (EMD) 2026 Live Meet Database

Generated: 2026-09-20

## Purpose

A local database of every horse, trainer, and jockey that raced at Emerald
Downs (track code EMD) during the 2026 live racing meet, built for a personal
horse-racing prediction hobby project (Pick-5-Predictor).

## Data source

Daily entries/results pages from Horse Racing Nation, one page per race date:

```
https://entries.horseracingnation.com/entries-results/emerald-downs/YYYY-MM-DD
```

Each date's page was fetched and parsed for every race on the card and every
horse entered in each race, along with post position, jockey, trainer,
finishing position, purse, distance, surface, and odds where shown on the
page. TwinSpires (JS single-page app, times out on fetch) and Equibase
(returns HTTP 403) were deliberately not used, per project instructions.

## Date range and schedule verification

The 2026 Emerald Downs meet ran Saturday, May 2, 2026 through Monday,
September 7, 2026 (Labor Day) — a 51-day meet announced by the track as
"18 Saturdays, 18 Sundays, 13 Fridays, and holiday racing on Memorial Day
and Labor Day."

A naive weekday pattern (every Sat/Sun in range, every Fri from June 5
onward, plus Memorial Day) produces 54 candidate dates, which is 3 more than
the announced 51. The authoritative day-by-day schedule (from Emerald Downs'
own "2026 Emerald Downs Dates Announced" release) was used to resolve this:

- **Sunday, May 3, 2026** — dark (opening weekend was Saturday-only; no
  Sunday racing on May 3).
- **Saturday, July 4, 2026** — dark (no racing on Independence Day itself;
  the Friday July 3 "Fireworks Spectacular" card and the Sunday July 5 card
  bracket it).

Removing those two dates from the naive pattern yields exactly 51 official
race dates, which was used as the base candidate list.

### Dates actually attempted and their outcomes

All 51 officially-scheduled dates were fetched. Of those, 4 announced Friday
dates returned no Emerald Downs data at all when fetched — the URL for that
date resolved to a generic multi-track national listing page that did not
mention Emerald Downs anywhere, rather than an Emerald Downs–specific
entries/results page. These were treated as dark days and skipped, per the
task's fallback instructions (any date returning no entries for Emerald
Downs is dark):

- 2026-08-07 (Friday) — dark
- 2026-08-14 (Friday) — dark
- 2026-08-21 (Friday) — dark
- 2026-08-28 (Friday) — dark

Every other Friday in the meet (June 5, 12, 19, 26; July 3, 10, 17, 24, 31;
August 7 excepted above) had a live card. In other words, once August
started, none of the four remaining Fridays in the meet actually raced,
despite being listed as live dates in the pre-season press release.

**Result: 47 of the 51 officially-announced dates had confirmed racing data;
4 were confirmed dark and skipped.**

Full list of the 47 race dates with data:
2026-05-02, 2026-05-09, 2026-05-10, 2026-05-16, 2026-05-17, 2026-05-23,
2026-05-24, 2026-05-25, 2026-05-30, 2026-05-31, 2026-06-05, 2026-06-06,
2026-06-07, 2026-06-12, 2026-06-13, 2026-06-14, 2026-06-19, 2026-06-20,
2026-06-21, 2026-06-26, 2026-06-27, 2026-06-28, 2026-07-03, 2026-07-05,
2026-07-10, 2026-07-11, 2026-07-12, 2026-07-17, 2026-07-18, 2026-07-19,
2026-07-24, 2026-07-25, 2026-07-26, 2026-07-31, 2026-08-01, 2026-08-02,
2026-08-08, 2026-08-09, 2026-08-15, 2026-08-16, 2026-08-22, 2026-08-23,
2026-08-29, 2026-08-30, 2026-09-05, 2026-09-06, 2026-09-07.

Dark dates skipped: 2026-08-07, 2026-08-14, 2026-08-21, 2026-08-28.

## File structure

```
data/
  horses/
    _index.json          <- array of {name, file, appearances} for every horse
    <slug>.json           <- one file per unique horse
  trainers/
    _index.json
    <slug>.json           <- one file per unique trainer
  jockeys/
    _index.json
    <slug>.json           <- one file per unique jockey
  README.md               <- this file
```

Filenames are slugified names: lowercase, apostrophes stripped, all other
non-alphanumeric runs collapsed to a single hyphen (e.g. "Golden Tempo" ->
`golden-tempo.json`). Two different entities that would slug to the same
filename are disambiguated with a `-2`, `-3`, ... suffix (checked during
generation; none occurred in this run).

Each entity file has the shape:

```json
{
  "name": "Great Runner",
  "role": "horse",
  "track": "Emerald Downs (EMD)",
  "season": 2026,
  "total_appearances": 7,
  "appearances": [
    {
      "date": "2026-05-02",
      "race_number": "6",
      "post_position": "1",
      "jockey": "Alex M. Cruz",
      "trainer": "Jorge Rosales",
      "finish_position": null,
      "odds": "9/5",
      "purse": "13000",
      "distance": "1M",
      "surface": "Dirt"
    },
    ...
  ]
}
```

Trainer and jockey files use the same envelope but each appearance entry
carries `horse` plus the other connections (jockey files carry `trainer`;
trainer files carry `jockey`) instead of both `jockey` and `trainer`.

Deduplication is by exact name match (case-insensitive, whitespace
normalized). Appearances accumulate across the whole season for each unique
entity, sorted by date then race number.

## Data quality caveats

- **Entity counts**: 682 unique horses, 103 unique trainers, 41 unique
  jockeys across the 47 confirmed race dates.
- **Source is AI-summarized**: each date's page was fetched with a
  small-model web-fetch tool that converts HTML to a structured text
  summary before returning it. The summaries were requested in an explicit,
  complete, pipe-delimited format (not a "notable names" summary), and all
  47 pages returned a `RACE_COUNT` plus a full per-horse breakdown for every
  race on the card, but the underlying summarization step means occasional
  transcription slips (a misspelled name variant, a swapped digit in odds,
  etc.) cannot be fully ruled out. Treat exact spellings/odds as best-effort,
  not authoritative.
- **Missing finish positions**: many entries show `finish_position: null`.
  The source pages generally only displayed finish position for horses
  that placed in the money (or otherwise didn't always show all finishers,
  e.g. only positions 1-4 for a 5-8 horse field); horses without a shown
  finish position are recorded with `finish_position: null` rather than a
  guessed value.
- **Quarter Horse races on two Emerald Downs cards**: 2026-07-26 and
  2026-08-15 each included 2-3 non-Thoroughbred, 350-440-yard Quarter
  Horse races on the same Emerald Downs entries/results page (a distinct
  jockey/trainer colony from the Thoroughbred meet). These were included in
  the database for completeness since they appeared on the Emerald Downs
  page for those dates, but are flagged in the raw notes as atypical for the
  main Thoroughbred meet and may be worth filtering out separately for a
  Thoroughbred-only prediction model.
- **Track condition/pace notes, video, etc.**: not captured — only the
  fields listed above were requested and are present.
- **Dark-day detection method**: a date was classified dark only after the
  fetch tool was explicitly asked to distinguish "no entries" from "generic
  multi-track fallback page," and confirmed twice for the first dark date
  encountered (2026-08-07) before extending the same treatment to the other
  three. No date failed outright (HTTP error) — all 4 dark dates returned
  HTTP 200 with a generic non-Emerald-Downs page.
- **No dates were skipped to save time.** All 51 officially-scheduled dates
  were individually fetched.

## Second pass: age/sex backfill (added 2026-09-20)

The original scrape (above) did not request age or sex, so those fields were
absent from every horse file. A second pass backfilled them:

- **Source**: the same 47 confirmed-live entries/results pages listed above
  (`https://entries.horseracingnation.com/entries-results/emerald-downs/YYYY-MM-DD`).
  A spot-check of 3 dates (2026-05-02, 2026-06-13, 2026-08-01) confirmed the
  pages do show an age/sex tag for *some* horses in each race, formatted as
  `<age><sex-code>` (e.g. `9G` = 9-year-old gelding, `3F` = 3-year-old filly),
  generally in the rightmost column of each horse's entry row. Sex codes seen
  on these pages: `C` = colt, `F` = filly, `G` = gelding, `H` = horse
  (intact male, 5+), `M` = mare. All 47 confirmed dates were then re-fetched
  and parsed for this tag, one line per horse per race.
- **Coverage is partial on the source itself**: even on dates with a live
  card, the age/sex tag was shown for only some of the horses in a given
  race, not all of them — many entries had no visible tag at all
  (`finish_position`-style gaps, not a fetch failure). This matches the
  page's own display behavior, not a scraping error.
- **Merge rule**: for a horse that showed an age/sex tag on more than one
  date, the value from its most recent dated appearance (among dates where
  a tag was actually shown) was used as the horse's current `age`/`sex`.
  Age is not expected to change within one meet season, but the small-model
  page-summarization step used for this database (see "Source is
  AI-summarized" above) occasionally produced inconsistent tags for the same
  horse across dates; taking the latest observed value is a best-effort
  resolution, not a guarantee of correctness. No age was ever estimated,
  interpolated, or guessed for a horse that never showed a tag.
- **Fields added**: `"age"` (integer) and `"sex"` (one of `"colt"`,
  `"filly"`, `"gelding"`, `"horse"`, `"mare"`, normalized from the source's
  single-letter code) were added as top-level fields to every horse file in
  `data/horses/<slug>.json` (inserted after `"role"`), and mirrored onto the
  matching entry in `data/horses/_index.json`. No existing field (`name`,
  `role`, `track`, `season`, `total_appearances`, `appearances`) was
  modified.
- **Result**: of the 682 unique horses in the database, **522 had age/sex
  data recoverable from at least one date page and were backfilled; 160
  never showed an age/sex tag on any of their appearances and were left with
  `"age": null, "sex": null`** rather than a guessed value. All 682 horse
  files and all 682 `_index.json` entries carry the two new fields (present
  and populated, or present and null) — none were skipped or left in their
  original pre-backfill shape.

## Regenerating / extending

The raw per-date pipe-delimited extracts this database was built from are
not included in this folder (they lived in a scratch/session-temp
directory during generation). To refresh or extend the database for a
future season, re-fetch each date's URL, parse `RACEINFO|` and `RACE|`
lines, and re-run the aggregation logic described above (dedupe by
lowercased name, accumulate appearances, write one JSON file per entity
plus the three `_index.json` files).
