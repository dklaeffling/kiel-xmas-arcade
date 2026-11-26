# Kiel Christmas Arcade — Design Draft

## Intent

Create a small, shareable Christmas game website for Kiel Institute colleagues. Players open one link on a phone or laptop, read a brief description of two games, and choose one. Each game should take less than 10 minutes and be funny and easy to understand.

## Site

- Working umbrella title: **Kiel Christmas Arcade**.
- Landing page has two game cards with a short description and a Play button.
- Game titles: **Sleighing Kiel** and **Santa's Supply Chain**.
- Visual direction: a cozy pixel-art Christmas arcade, with a winter-night palette, warm window lights, evergreen, gifts, snow, and twinkling decorations. Reuse the same visual language across the landing page and both games.
- Sound should be optional and limited to short original cues, such as bells, a parcel landing, or a snowstorm; do not rely on copyrighted music.
- The site is a responsive static website published as a separate GitHub Pages project site. Its free-plan repository must be public, and the page is publicly accessible.
- No sign-in, accounts, shared leaderboard, or back-end service. Use keyboard controls on computers and touch controls on phones.

## Game A: Sleighing Kiel

- A short side-scrolling jump-and-run through snowy Kiel.
- Proposed objective: deliver an oversized Christmas tree to the Institute's main hall; collect presents as optional bonuses.
- Include a few recognizable Kiel and Institute visual cues. Berlin is optional and should only appear if it fits naturally.
- Keep controls to move and jump; one level and one clear finish.
- Use snow, lights, presents, and a warm illuminated Institute entrance to carry the Christmas look into the level.

## Game B: Santa's Supply Chain

- A short sourcing-and-resilience strategy game, not a full business simulator.
- Santa allocates present orders across three supplier locations representing reshoring, friendshoring, and low-cost distant sourcing.
- Supplier cards show cost, capacity, and disruption risk before the player decides. Concentrating orders can offer a higher reward if conditions stay clear; diversifying costs more but reduces exposure to a storm affecting one location.
- A visible, randomized snowstorm/disruption outcome resolves the sourcing decision. There is no insurance product; diversification itself is the hedge.
- Score delivered presents and remaining budget. Keep the risk information clear enough that players can make an informed gamble.
- Use supplier cards, parcel icons, and an animated storm so the risk/reward choice stays legible and festive.

## Approaches considered

- **Static HTML/CSS/JavaScript on GitHub Pages (selected):** simple to share, no server needed, suitable for two short browser games and public access.
- **A game framework:** can provide more built-in movement and animation tools, but adds setup and complexity that may not pay off for this small site.
- **Google Sites or a game portal:** can be convenient for publishing, but offers less direct control over a single custom-branded two-game experience.

## Non-goals and limits

- No multiplayer, accounts, data collection, or online score comparison.
- No detailed economic lecture or realistic global trade simulation; the strategy game's focus is the visible cost-versus-resilience choice.
- No use of official logos or Institute artwork unless supplied or separately approved. Institute and Kiel references can be represented with original simple visuals.
- Both games should remain short and playable on phone and computer.

## Calls for approval

1. Use **Kiel Christmas Arcade** as the umbrella site title.
2. Make the Christmas tree the main objective in **Sleighing Kiel**, with presents as bonuses.
3. Use the described supplier-risk and diversification mechanic for **Santa's Supply Chain**.

The GitHub Pages approach is settled: publish from a separate public repository, leaving any existing personal site untouched.
