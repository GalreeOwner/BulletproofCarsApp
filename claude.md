# claude.md — Tuunup Project Instructions for Claude Code

> Rebuilt on branch `mvp-rebuild` (29 Nov to 5 Dec 2026). The old pipeline (admin pages, ingest, extract and promote routes, repair guides, `vehicle_issues`, `source_documents`) is gone; do not bring it back.

## Owner decisions (Sam, 29 Nov 2026)
**Sam is a non-coder.** Explain each step in plain language; stop for approval before deleting anything, touching the database schema, or anything involving keys.

**What Tuunup is:** pick Year → Make → Model, get an urgency-ranked list of the parts most likely to fail, with quality replacement parts to buy. Three goals, in order: (1) simple, clean design that gets people to the right part fast; (2) a real parts library for car owners; (3) affiliate revenue.

- **Domain:** tuunup.com only. tuunli.com is out of scope.
- **Nothing is gated.** The whole checklist and every part link is open, for search ranking and clicks. Email sign-up appears *after* the checklist ("Found what you needed? Get an email if a recall comes up"). No accounts, no login.
- **Urgency:** REPLACE NOW (owners report the failure itself causing crashes/fires) / PLAN FOR IT (strands you, 15%+ of the generation's complaints, or the carmaker issued a service bulletin about it) / WATCH IT. Fixed formula in `scripts/library/urgency.ts`, never AI. Claude only confirms facts it reads (strands, caused the crash).
- **Generations (Sam, 2 Dec 2026):** issues are worked out once per generation (years that share a design) and listed on every year of it, each year showing its own complaint count. A year is left out only when the evidence shows the part changed or the failure is limited to certain years. Urgency is set per generation, so a badge never flips between sister years. Claude also merges NHTSA categories that are the same failure (a sun visor filed under both STRUCTURE and EQUIPMENT); a merged row's `nhtsa_component` is the categories joined with ` + `.
- **Recalls (Sam, 2 Dec 2026):** NHTSA says a recall was *issued* for the model year, not whether one car still needs it, and many recalls are minor. Every recall goes in its own **Recalls box** on the page ("Recall issued: free fix at the dealer. Check your VIN.", linking to nhtsa.gov/recalls), never mixed into the main list, with no shop links. Recall rows have `has_recall = true` and `nhtsa_component` `RECALL <campaign>`. A recall also carries the REPLACE NOW badge (urgency 1) only when NHTSA says to park the car or 5+ owners report the recalled failure; otherwise urgency 3. Owner complaints that describe the recalled defect are folded into the recall row.
- **Not a mechanic (Sam, 2 Dec 2026):** Terms of use page plus a short disclaimer on every car page and in the footer: Tuunup shows public owner-complaint and recall data, is not a mechanic, cannot diagnose a specific car, and is not liable for damage, repairs or parts. Drafted in Step 4; a lawyer should review it before launch (absolute "no liability in any circumstance" wording is not enforceable everywhere, so it is written as a strong standard limitation).
- **Data sources (free only, Sam 29 Nov 2026):** automated: NHTSA complaints (bulk files, with mileage at failure and towed), NHTSA manufacturer service bulletins, NHTSA recalls. RepairPal, Edmunds, KBB, forums and Humble Mechanic are cross-checked lightly by hand into `issue_sources` (fact + link, never copied text); never bulk-scraped, never bot-protection workarounds. No Reddit. **Update (Sam, 17 Dec 2026):** automated collection is fine where it is legal and the site allows it (check its terms and robots.txt first; still no bot-protection workarounds). Combine several sources, write it in our own words, and never publish anything that identifies a person. Keep the source link in `issue_sources`.
- **Library before money (Sam, 13 Dec 2026):** no affiliate applications or links until organic traffic arrives. First a full library (every brand, model and generation with real complaint volume: about 490 models and 4,600 model-years 2000–2025 in the NHTSA files) and SEO/AEO, plus a job difficulty rating. **Free work first, paid Claude wording last and measured.** Source order: NHTSA files first (free, structured, already downloaded); forums and review sites only checked by hand on the most-visited pages, saved as linked sources in `issue_sources`.
- **Library builder:** `npm run build-library -- --make Honda --model Civic --years 2006-2011` (or `--all`; `--ai opus|sonnet`, `--now`, `--resume`, `--dry-run`, `--no-ai`, `--refresh-data`). Uses Claude's batch service by default (half price, usually under an hour; `--resume` after closing the window). Only issues with 5+ complaints across the generation are considered. Stale rows from an earlier run are deleted unless parts, guides or sources are attached. Runs locally only; keys in `.env.local`; NHTSA downloads and recall lookups cache in `.cache/` (gitignored). **A paid run over 60 generations stops and prints its rough cost unless given `--yes`** (`MAX_UNCONFIRMED`); a bare `--all` is about $100, so always try `--no-ai` first.
- **The catalogue (Stage 1, 13 Dec 2026):** `scripts/library/catalog.ts`, one row per car: 419 cars, 921 generations, model years 2000–2025, every car with 300+ NHTSA complaints after merging spellings (BMW 328I/335XI → 3 Series; `DODGE|RAM 1500` → Ram 1500). Covers 95% of all complaints in the bulk files. Hybrids and EVs with 300+ complaints of their own stay separate cars; motorcycles, RVs and heavy truck chassis are left out. `vehicles.ts` parses it and refuses duplicates, overlapping generations, or an NHTSA name on two cars. Generations were drafted from public model histories; rows marked `"check"` and the busiest cars are on Sam's list in `docs/catalog-spot-check.md`. A car shows on the site only once the builder has written its problems.
- **Repair difficulty (Stage 2, 13 Dec 2026):** `scripts/library/jobs.ts`, 152 hand-written repair jobs, each with one of four levels (DIY: easy, DIY: moderate, Professional, **Pro only: safety**, Sam's choice), a time range and the tools. A problem gets a job by matching its part name against the jobs in order, first fit wins; a job's `not` pattern hands a name on. Part name only: matching on titles was tried and gave more wrong answers than right. No match means no rating, never a guess. "Pro only: safety" covers airbags, seat belts, anything that opens the brake hydraulics (calipers included), steering racks and shafts, high voltage and fuel under pressure. `npm run check-jobs` (read-only, free) reports coverage; `-- jobs` lists what each job caught and must be read after any pattern change. At creation: 97.7% of the 7,310 live problems matched. The fourth level needs `supabase/migrations/20261213000000_job_difficulty.sql` (applied 15 Dec 2026). Job links are worked out fresh on every save (`linkJobs` in `scripts/library/db.ts`), so `issue_jobs` is NOT on the "hand-made" list that protects a problem from cleanup. After changing `jobs.ts`, run `npm run link-jobs` (free) to relink every saved problem. Pages show the level, job, time and tools on each problem (recalls get none: the fix is free at the dealer), a "Which problems can you fix yourself?" FAQ answer, and a section on `/how-it-works`. The old Claude-guessed "DIY friendly" tag is no longer shown.
- **Extended warranties (Sam, 18 Dec 2026):** `scripts/library/warranties.ts`, programs where the carmaker covers one part for longer, worded by hand (no AI) from the carmaker's own document at NHTSA. Nothing goes in until its document has been read. `npm run load-warranties -- --dry-run` prints which listed problem each program matches; without the flag it replaces the contents of `warranty_extensions` and `warranty_extension_years`. **Run it after every library refresh**, because rebuilt problem rows lose their "May be covered" tag. The year page shows the box only while a car of that year could still be covered. The full review list, including about 80 smaller programs not yet read, is `docs/warranty-extensions-review.html`. Left out on purpose: Volkswagen door wiring (its clock starts at the recall repair), the Pilot and Ridgeline start button (no letter found), and the 2017 MDX and Pilot transmission warmer (only a handful of cars qualify).
- **AI cost (Stage 3, 15 Dec 2026):** measured on five generations (Prius 2018, Outback 2022, Sorento 2018, Cherokee 2016, Fusion 2010) against their live Sonnet wording, about $1 of tests. **Haiku 5.5 at high effort with all 18 excerpts** (`--ai haiku --effort high`) reads close to Sonnet at about a fifth of a Sonnet batch: about $0.025 per generation in batch, about $20 for all 919. Weaker than Sonnet in two ways: it lists more tiny issues (0 to 1 complaints), and it missed the 2018 Sorento's engine-bay fire in every run. Medium effort guessed causes (it blamed the Cherokee's stalling on the oil pump) and once ran out of room; 9 excerpts made duplicates and missed the fire, so both are rejected. Haiku thinks for about 50,000 output tokens per generation, which is why `max_tokens` is 64,000. Haiku has two price cards: a request over 100,000 input tokens costs five times as much; 81 of the 919 are over (`--count-tokens`, free, measures any run). Instant mode streams (`--now` refused long answers otherwise). Live wording exists for 96 generations of 35 cars (Sonnet; Opus for the Civic).
- **First paid batch (Stage 4, 15 Dec 2026, Sam approved about $18):** Haiku, high effort, every car in the catalogue except the 35 with live Sonnet wording (`--skip` with their URL names). 774 generations sent; 754 saved first time for $13.69; 18 ran out of room at 64,000 tokens (big trucks and vans) and 2 left out a recall, all 20 saved on retry at the instant price for about $1.50, so `max_tokens` is now 128,000. One generation (Toyota Sequoia 2023-2025) has too little evidence. Total about $15.20. The library is now 78,619 problems over 5,078 car years, 96.9% with a repair job. **Second batch (15 Dec 2026, Sam approved about $4):** the 35 Sonnet cars' missing years (2000-2007 and 2021-2025) on Haiku, high effort, using `--all --only <the 35 URL names> --years 2000-2007,2021-2025`. Their 2008-2020 years keep the Sonnet wording: only the requested years are saved, though Claude sees the whole generation's evidence. 100 generations, 99 saved for $2.86; the Accord 2003-2007 left out a recall and saved on retry for $0.20 (total about $3.06). Toyota Camry XV80 (2025) has too little evidence yet. Library: 86,578 problems, 97.0% with a repair job; sitemap 5,673 pages.
- **Fetch cache (15 Dec 2026):** Next.js stores database replies and keeps them between builds, so a build served day-old data and every new car showed "not found". `lib/supabaseClient.ts` labels each server process's requests with its start time so old replies never match; `cache: "no-store"` is not an option because Next then refuses to pre-build pages. A full build takes about 4 minutes since. After testing in a browser, a page that was "not found" earlier may be the browser's own copy: fetch with `cache: "no-store"` before believing it.
- **Fitment is absolute.** A part is listed only when its fit to the exact year, model, **trim and engine** is confirmed from a real catalogue (FCP Euro for European cars; an OEM parts catalogue or the maker's own fitment data otherwise). AI never invents or guesses a part number; only factory part numbers, and upgrade/OE-match parts only when the maker cross-references that factory number or lists the exact vehicle. Unverified = not shown.
- **Part tiers:** OEM, OE match, Upgrade. **No economy parts, ever.** No RockAuto.
- **Affiliate stores:** Amazon Associates, AutoZone, Advance Auto Parts, CarParts.com, CARiD, Summit Racing, JEGS, FCP Euro, 1A Auto (programmes still to verify). **No eBay** (used parts).
- **No prices shown**, only "Check price". **Affiliate disclosure** on every page, small and discreet (but present: FTC and Amazon require it).
- **Weekly link check** of every store link; dead links are hidden and Sam gets a report.
- **No YouTube how-to links or repair guides in v1** (maybe later). The tables `jobs`, `issue_jobs`, `job_parts` and `job_resources` exist, empty, so guides can be added without changing other tables. Nothing in v1 reads or writes them.
- **SEO/AEO is the main growth channel:** one pre-rendered page per year/make/model; trim is picked on that page, not in the URL.
- **Style:** `docs/style-guide.html` ("the service manual, not the race poster"): black, Archivo condensed + IBM Plex Sans + IBM Plex Mono, amber accent, red only for REPLACE NOW.
- **Project skills:** `.claude/skills/tuunup-design`, `tuunup-seo-copywriter`, `tuunup-affiliate-strategist`.


---

## Stack
- **Next.js 16 (App Router), TypeScript**, Supabase (Postgres), Vercel. Import alias `@/`.
- Pages are **built ahead of time** (`generateStaticParams`) and refreshed daily (`revalidate = 86400`). In Next 16, `params` is a Promise: `const { make } = await params`.
- **Two ways to touch the database, never mixed:**
  - The **site** reads with the public key only (`@/lib/supabaseClient.ts`, through `@/lib/library.ts`). It never writes. There is no admin client in the app.
  - The **library builder** (`scripts/`) writes with the service role key, locally, from `.env.local`. It never runs on Vercel.
- Supabase returns at most 1,000 rows per request: read lists through `allRows()` in `lib/library.ts`.

## Env variables
| Name | Where | Used by |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `.env.local` + Vercel | site and builder |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `.env.local` + Vercel | site (public read key) |
| `SUPABASE_SERVICE_ROLE_KEY` | `.env.local` only | builder (writes). Not needed on Vercel; ask Sam before removing it there |
| `ANTHROPIC_API_KEY` | `.env.local` only, **never Vercel, never committed** | builder (wording) |

Never paste a key into chat or code. `.env*` is gitignored.

## Database (migrations in `supabase/migrations/`, the source of truth for columns)
`makes` → `models` → `generations` (year ranges) and `trims` (year, name, engine, drivetrain).
- **`issues`**: one row per model, year and problem. Unique `(model_id, year, nhtsa_component)`; `nhtsa_component` is the re-run key (`A + B` for merged categories, `A : term` for a split, `RECALL <campaign>` for recalls). Carries title, part_name, symptom, urgency (1 replace now, 2 plan for it, 3 watch it), complaint_count, has_recall, recall_campaigns, tsb_numbers, crash_or_fire, strands_driver, diy_friendly, miles_low/high, towed_count, sort_order, updated_at.
- **`issue_sources`**: hand cross-checks (fact + link). Empty so far.
- **Parts layer (empty, next phase):** `parts` (tier oem / oe_match / upgrade, never economy), `part_fitments` (part ↔ trim, with the catalogue URL that proves it), `issue_parts`, `stores`, `offers` (affiliate link + the part number the weekly check expects on the page), `link_clicks`.
- **Guides (empty, not in v1):** `jobs`, `issue_jobs`, `job_parts`, `job_resources`.
- `subscribers`: recall email sign-up (not built yet).

## Pages
| Path | File | Notes |
|---|---|---|
| `/` | `app/page.tsx` | Hero, Year → Make → Model picker (`CarPicker.tsx`), cars we cover |
| `/:make` | `app/[make]/page.tsx` | Models for a make |
| `/:make/:model` | `app/[make]/[model]/page.tsx` | Years grouped by generation |
| `/:make/:model/:year` | `app/[make]/[model]/[year]/page.tsx` | The checklist: known problems, Recalls box, FAQ, other years. JSON-LD BreadcrumbList + ItemList + FAQPage. "Done" ticks are saved on the device only (`DoneBox.tsx`) |
| `/how-it-works` | `app/how-it-works/page.tsx` | Method page: sources, generations, urgency rules. Numbers read from `RULES` and `MIN_COMPLAINTS` in `scripts/library/urgency.ts`; describe only what is live |
| `/terms` | `app/terms/page.tsx` | Draft: governing state and contact still missing; lawyer review before launch |
| `/sitemap.xml` | `app/sitemap.ts` | Indexed pages only, each dated by its own latest change |
| `/robots.txt` | `app/robots.ts` | Everything allowed; AI crawlers named and welcomed |
| `/llms.txt` | `app/llms.txt/route.ts` | Plain-text site map for AI answer engines |

- A year page with fewer than **3** complaint-based problems (`MIN_ISSUES_TO_INDEX`) is `noindex` and left out of the sitemap and llms.txt.
- Canonical host: **`https://www.tuunup.com`** (`lib/site.ts`, Sam 13 Dec 2026). The bare domain redirects to www in Vercel; canonicals, the sitemap and llms.txt all use www. Keep the two in step or Google gets mixed signals.
- **Vercel Analytics** (`<Analytics />` in `app/layout.tsx`): cookieless page counts, no banner needed. Turn it on in the Vercel project's Analytics tab.
- **Google tag** (Sam, 15 Dec 2026): Tag Manager container `GTM-W884L227`, pasted as Google gave it into the `<head>` of `app/layout.tsx`, so it is on every page once. Unlike Vercel Analytics, Google Analytics sets cookies: the Terms/privacy wording should say so before the lawyer review.

## Code style
- TypeScript, no `any` where avoidable. Small components. Plain, friendly copy, no jargon.
- Style tokens live in `app/globals.css` (from `docs/style-guide.html`); radius 2px; red only for REPLACE NOW. No Tailwind classes in new code.
- A content and data site, not SaaS: simpler is always better.

## What not to build
- No accounts or login. No gating of any kind.
- No admin pages in the app: the library is built by the local script.
- No prices on the site, no economy parts, no eBay, no RockAuto, no AI-guessed part numbers.
- No YouTube links or repair guides in v1.

## Search wording (Sam, 6 Dec 2026)
Pages are shaped around how people actually search, and every answer is worked out from the data, never typed in:
- **Year page:** title `2016 Honda Civic Problems: 19 Known Issues & 5 Recalls`; h1 "… problems". Each problem shows its system (`systemOf()` in `lib/library.ts` turns NHTSA categories into searched words: "Transmission", "Brakes"). FAQ: most common problems, recalls, up to three "Does the … have transmission problems?" (transmission and engine first, since those are searched most), "At what mileage…", and "How does the 2016 compare with other years?".
- **Model page:** title `Honda Civic Problems by Year (2008–2020) & Years to Avoid`. Most reported problems across years, the years with the most complaints, and FAQ for "years with the most / fewest problems".
- **Never a verdict.** Year comparisons are complaint counts, always with the caveat that more cars sold and more years on the road mean more reports. Never "reliable", "best" or "worst" as Tuunup's own judgement.
- The visible FAQ and the FAQPage markup come from the same `faq` array, so they can't drift.
