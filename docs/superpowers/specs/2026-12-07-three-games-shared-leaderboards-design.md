# Three Games and Shared Leaderboards Design

**Date:** 2026-12-07  
**Status:** Approved by user  
**Project:** Kiel Christmas Arcade

## Goal

Expand the Christmas arcade from two games to three, make the first runner more lively, and show shared top-five records for each game on the homepage. The games should remain easy to start, work on phones and laptops, and take no more than about ten minutes per play.

## Current site

The home page currently offers **Sleighing Kiel** and **Santa's Supply Chain**. Sleighing Kiel is a keyboard/touch side-scrolling game with a 3,350-unit route, obstacles, gifts, and an Institute finish. Santa's Supply Chain is a short sourcing game that calculates a score from deliveries minus sourcing cost. Neither game currently saves scores. The pixel-art Institute and Christmas decorations already in the project stay in place.

## Proposed experience

### Shared nickname

- Ask for a public nickname on the home page before a player submits a record. Reuse it across all three games and remember it on that browser/device.
- Do not request real names, email addresses, or passwords.
- Explain briefly that records and nicknames appear on the shared public leaderboard.

### Game 1: Sleighing Kiel

- Keep the existing side-scrolling controls and present-delivery objective.
- Extend the route by roughly one third (from 3,350 to about 4,400 world units), adding more snowy Kiel scenery and a longer approach to the decorated Institute.
- Add snowballs that travel toward Santa from ahead. They can be jumped over; a collision causes a brief setback, similar to the existing obstacle penalty.
- Make the sleigh and tree follow Santa's jumps with a short, visibly delayed vertical response, so they lift and land after him instead of staying fixed to the ground.
- Record completion time in seconds. A shorter time ranks higher. Only a completed delivery is eligible.

### Game 2: Santa's Snowstorm Sprint (working title)

- Add a simple Temple Run-inspired, three-lane auto-runner with pixel-art Santa and the same Christmas/Kiel visual language.
- Santa runs forward automatically. Players switch lanes with left/right keys or touch buttons and jump with up/space or a touch button. Obstacles and snowballs end a run on collision.
- A run ends on collision or at a 180-second cap. Display survival time; longer time ranks higher. At the cap, the player has completed the maximum run and can be listed at 180 seconds.
- This is a separate, optional third game. It does not replace Sleighing Kiel.

### Game 3: Santa's Supply Chain

- Keep the existing supplier-allocation and snowstorm-risk decisions.
- Submit the existing final score (`delivered × 4 − sourcing cost`) to the leaderboard. Higher score ranks higher.
- Show a short explanation of delivered gifts, cost, storm outcome, and final score before or alongside the record result.

### Home page leaderboards

- Add a compact top-five leaderboard to each of the three game cards.
- Show rank, nickname, and formatted record (time for the two runners; points for Supply Chain).
- Make the order clear: fastest completion for Sleighing Kiel, longest survival for Snowstorm Sprint, and highest points for Supply Chain.
- On loading, show a brief loading state; if no scores exist, show a friendly empty state. If the service is unavailable, keep the games playable and show that records could not be loaded or submitted.
- Keep each leaderboard readable on mobile; do not make the game cards excessively tall.

## Shared score storage

- Use Firebase Authentication's anonymous sign-in and Cloud Firestore with the free Spark plan as the shared store for the static GitHub Pages site. Anonymous sign-in requires no visible account, password, or personal information.
- Keep one best record per anonymous browser identity per game; only replace that record when the player improves it. Query and display the top five records for each game. Firestore may therefore hold more than five records per game, but the expected volume is tiny at this event's scale.
- A record contains the game identifier, nickname, score value, and submission time. Nicknames are public. Do not store contact or identity information.
- Firestore security rules allow public reads and restrict each anonymous identity to writing its own records, with document shape and score bounds validated. No browser can directly overwrite another browser's record.
- The games are casual and have no prizes. Client-submitted scores are not fully tamper-proof; a player can manipulate a browser or create another anonymous identity. Do not describe the leaderboard as a competition with verified results.
- Firebase configuration is public client configuration, not a secret key. Keep database access limited with security rules; do not put a privileged service credential in the website.

## Visual and interaction direction

- Continue the existing pixel-art Christmas style: dark winter sky, red/green/gold accents, stars and handmade pixel decorations, and the three-storey Institute with its revised roof.
- Draw the new runner and any additional decorations in the same visual style. Do not use emoji for game art.
- Keep controls and short instructions visible before play, including touch controls on phones.
- Follow the existing project's reduced-motion and responsive conventions where present.

## Out of scope

- User accounts, password sign-in, verified identities, prizes, moderation tools, seasonal resets, and a global login system.
- Additional game modes beyond these three.
- Making the scores cheat-proof.

## Acceptance criteria

1. The homepage presents all three named games with a short description, approximate play time, and an individual shared top-five board.
2. Sleighing Kiel has a noticeably longer route, incoming jumpable snowballs, and a sleigh/tree whose vertical movement trails Santa's jump and landing.
3. Snowstorm Sprint plays on desktop and phone, uses lane changes and jumping, and ends on collision or the 180-second cap.
4. Each game submits its correctly oriented record: lowest completion time, highest survival time, or highest Supply Chain points.
5. A nickname entered once on a device is reused for later games and submissions; the user can edit it.
6. Scores saved from one browser can appear on the homepage in another browser/device.
7. Empty, loading, and service-error states do not prevent someone from playing.
8. Firebase access is constrained by security rules; each anonymous browser identity can keep one best record per game, while the homepage shows only the top five per game.

## Decisions needing user review

- Working title **Santa's Snowstorm Sprint** for the additional Temple Run-style game.
- The 180-second maximum for one Snowstorm Sprint run.
- Remembering a nickname on the browser/device and using it across all games.
- Keeping one best record per anonymous browser identity and displaying only the top five. This is straightforward with Firebase and avoids clients replacing the shared top-five list, but it does not guarantee exactly five stored records.
- The casual, client-submitted leaderboard limitation described above.
