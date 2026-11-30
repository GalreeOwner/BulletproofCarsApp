---
name: tuunup-design
description: Use when designing, building, changing, critiquing or polishing any Tuunup screen, component, empty state, email layout or page template, or when Sam says something looks off, generic, cluttered or "AI-made". Encodes the Tuunup style guide ("the service manual, not the race poster") plus the speed, accessibility and click-through rules every screen must meet.
---

# Tuunup design

The source of truth is `docs/style-guide.html`. Read it before any visual change. This skill turns it into rules you can check code against. Sam's words override this file; this file overrides your defaults.

## The job of every screen
Get a car owner from "what's wrong with my car?" to the right part link in as few seconds and taps as possible. Design for two readers at once: the novice who needs plain words, and the enthusiast who wants the exact part number. Every screen leads with the part, never with decoration.

## Tokens (never type hex values outside the tokens file)
| Token | Hex | Use |
|---|---|---|
| asphalt | #0C0D0E | page background |
| graphite | #141618 | cards, panels |
| gunmetal | #1D2023 | inputs, hover, raised |
| rule | #2B2F33 | hairline borders |
| steel | #8B929A | secondary text, WATCH IT badge, section markers |
| chalk | #ECEAE5 | primary text |
| amber | #FFB01F | the one accent: primary buttons, links, PLAN FOR IT |
| amber-ink | #1A1200 | text on amber |
| red | #FF4B36 | REPLACE NOW badge only |

- Never pure `#000` or `#FFF`. Never white text on amber.
- Red appears nowhere except the REPLACE NOW badge. If it shows up elsewhere it stops meaning "stop".
- Amber marks the single action. Section markers, numbers and decoration are steel, never amber.

## Type
- **Display:** Archivo, `font-stretch` ~68%, weight 800, uppercase, tight leading (0.92). Headlines, vehicle names, section titles, badges, buttons.
- **Body:** IBM Plex Sans 400/500/600. All reading text, item titles (600).
- **Specs:** IBM Plex Mono 400/500. Part numbers, fitment, counts, labels, eyebrows (uppercase, 0.1em+ tracking).
- Load with `next/font/google` so fonts are self-hosted, preloaded and cause no layout shift. Subset to latin. Only the weights listed.
- Body 16px minimum on phones (smaller makes iPhone zoom into inputs). Running text max ~62ch.

## Shape and layout
- Radius 2px. No pills, no fully rounded buttons. No shadows, gradients, glow, blur or textures.
- Hairline `rule` borders and spacing do the separating. Use a card border only to set off one object (a part pick, a panel), not every block.
- Mobile-first. Design at 375px, then widen. 16px minimum side gutter. No horizontal scroll ever.
- Tap targets 44px minimum (buttons, checkboxes, selects).
- Section markers read `#1`, `#2` in steel mono, and only where order is real. Never `01 / 02 / 03`.
- Motion: hover and focus only, 120ms colour transitions. Nothing animates on load. Respect `prefers-reduced-motion`.

## Components (match the style guide exactly)
- **Urgency badge:** REPLACE NOW = solid red, solid square lamp. PLAN FOR IT = amber outline, amber lamp. WATCH IT = rule outline, steel, hollow lamp. The shape differs as well as the colour, for colour-blind readers.
- **Tier tag:** `OEM`, `OE match`, `Upgrade` (Upgrade in amber). There is no economy tier, ever.
- **Checklist item:** checkbox → badge row → title (what goes wrong, plain words) → part name in mono → one-line symptom → part picks. The open recall box replaces part picks entirely (free at the dealer, no shop button).
- **Part pick card:** tier tag, part name, factory part number in mono, one "Check price" button. First pick is the solid amber button, the rest are ghost buttons, so the eye lands on one action.
- **Trim picker:** on the checklist page, above the parts. Parts appear only for the chosen trim and engine. Until a trim is picked, show issues and say "Pick your trim to see parts confirmed to fit."
- **Sign-up:** after the checklist, never before it and never as a gate or pop-up. "Found what you needed?" panel.
- **Affiliate disclosure:** one small steel line (11px) near the links and in the footer. Small, never hidden.
- **Empty and error states:** say what happened and what to do ("We haven't built the list for this car yet. Here are the closest years we have."). Never a blank page or a raw error.

## Performance (part of the design, not an afterthought)
Search ranking and click-through both depend on speed. Targets on a mid-range phone over 4G: LCP under 2.0s, CLS under 0.05, INP under 200ms.
- Checklist pages are statically generated (Server Components, no client fetch for the main content). The only client JavaScript is the checkbox state and the trim picker.
- No hero images on checklist pages. The vehicle name in type *is* the hero. If an image is ever added, use `next/image` with explicit size.
- No UI libraries, carousels, icon packs or animation libraries. Write the few icons as inline SVG, 1.5px stroke.
- Reserve space for anything that loads late so nothing shifts.

## Accessibility
- Contrast: chalk and steel on asphalt pass for body text; keep it that way when adding colours.
- Visible amber focus ring on every interactive element. Real `<button>`, `<a>`, `<select>`, `<label>`.
- The checkbox is a real checkbox (or `role="checkbox"` + `aria-checked`), and its saved state lives in localStorage inside try/catch.

## Never
Checker flags, carbon fibre, speed lines, flames, slanted "fast" italics, chrome or metallic gradients, neon glow, stock photos of mechanics, emoji as icons, pill buttons, fake prices, stars or ratings we don't have, pop-ups, countdown timers or fake urgency.

## Review before saying a screen is done
1. Does the part (or the next tap toward it) dominate the screen?
2. Only tokens? Red only on REPLACE NOW? One amber button per card?
3. Works at 375px with no sideways scroll, 44px targets, 16px inputs?
4. Static page, no layout shift, no new dependency?
5. Copy passes `tuunup-seo-copywriter` voice rules?
6. Does it look like something a person designed for car owners, or like a template? If a template, fix the part that reads generic.
