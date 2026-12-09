# Snowstorm Sprint clarity + English/German — Design (2026-12-09)

## Intent
Colleagues found it unclear which Snowstorm Sprint objects to jump or duck, and some colleagues don't speak English. Make the obstacles self-explanatory and offer every page in German.

## Decisions (user-approved)
- **Jump:** baubles, snowballs **and presents** (the old "crate" was drawn as a present; it becomes jumpable).
- **Duck:** a **garland arch** — two candy-cane posts with a thick garland and hanging lights, clearly above ducking Santa and below standing Santa; drawn over Santa so he visibly slips underneath.
- **Dodge (switch position):** a **big Christmas tree** standing in the road; too tall to jump, too low to duck. A group of three trees never blocks the whole road.
- **No visible lane lines** (three positions remain in the logic).
- **EN | DE toggle** next to ♪ on every page; all remaining text translated (pop-up placeholder, titles, labels, HUD, canvas start screens, in-game messages, end screens, score notes, all Supply Chain text, aria-labels).
- **Default language:** saved choice, else the browser language (German browsers → German), else English. Choice persists in `localStorage`.
- Push to GitHub when done (together with the pending Sleighing Kiel fix).

## Constraints
- As little text as possible (unchanged rule); German copy equally short.
- Static site, no build step, no dependencies. Score semantics and leaderboards unchanged.

## Approaches considered
- Translation: (chosen) one shared dictionary module + `data-i18n` attributes + a `langchange` event games listen to; alternative of separate German pages rejected (duplicate maintenance).
- Duck object: (chosen) garland arch; alternatives (low-flying sleigh, hanging banner) rejected — arch shows the gap below most clearly.

## Left to the builder
Exact pixel drawing, German wording (short, informal "du"), kind probabilities.
