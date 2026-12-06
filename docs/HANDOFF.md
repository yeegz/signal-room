> **6 Dec 13:45: read `docs/OPUS-HANDOFF.md` first.** Lessons 1 and 2 now run a hands-on step path (`handsTutorial`) instead of the question-card Coach described below.

# Signal Room: handoff (6 Dec 2026, hackathon day)

## State
- The game runs locally: `npm run dev` serves on http://localhost:5173, with the socket server on :3000.
- Nothing has been committed or pushed, and nothing is hosted yet. Hosting and the GitHub push both wait on the owner's yes.
- **Product framing:** a training week of seven lessons over four days. `client/src/lessons.ts` is the source of truth.
  - **Since 13:00 you only play the IT trainee.** Lessons 1–2 start at the security desk with the staff's actions already played out (`employeeStory` in `shared/engine.ts` `createGame`). Co-op and pair were removed from the game at 13:15 (owner's decision); their code is unreachable.
  - Lesson progress is stored in localStorage `signal-room:week`.
  - Each try's points are stored in `signal-room:attempts` (`client/src/lib/attempts.ts`).
  - Table mode for judges: `?fresh`, or localStorage `signal-room:table`=`1`.

## How a lesson is presented (keep it this simple)
- **One question at a time.** At the security desk, Lesson 2 opens the Coach card (`client/src/ui/Coach.tsx`, `client/src/coach.css`), not the full console. Each beat shows:
  - one record slip with the key fact highlighted;
  - one question with chunky choices (keys 1–9);
  - then Check, a right or not-quite footer with the reason, and Continue.
- **Answers are recorded.** The engine's `ANSWER` action fills `v.answers`. The first try counts as `ok`; a later right answer sets `solved`.
- **The answered beat stays on screen until Continue.** The `held` state in Coach keeps it there.
- **"Full desk"** opens the old tabbed console for free play.
- **Step changes:** `ObjectiveBanner.tsx` shows "done → next" in the centre. It waits until no panel is open, then holds for about 3.4 s.
- **Found info** appears as paper notes (toasts styled in `theme.css`, rendered with `Rich`).
- **Highlighting:** `Rich` in `client/src/ui/common.tsx` turns `**words**` into `<mark class="key">` and auto-styles asset tags, ports and the scam domain.
- **Results** (`client/src/ui/results/ResultsFlow.tsx`, `points.ts`) has up to seven screens:
  1. how it ended (`endings.ts`), with your choices and a rewind;
  2. points out of 100, with a tile for each part;
  3. every move you made (`decisions.ts`);
  4. progress;
  5. what you learned;
  6. the incident report;
  7. what next.
- **In play:**
  - the score pill shows each move's points (`ScorePill.tsx`);
  - Marcus gives one line per step (`MarcusGuide.tsx`);
  - live events become choice cards (`Moment.tsx`);
  - you write the incident ticket before filing (`IncidentTicket.tsx`).
- **"Did it run?"** The client never sees the variant before the debrief; use `ranKnown(v)` in `ui/ran.ts`.

## Hands-on 3D (Keep Talking / Papers, Please feel)
- `client/src/ui/hands/` has four pieces. Each drag also has a button or key alternative.
  - **Network closet:** PatchPanel. Pull a cable to isolate a port; the uplink needs a held pull.
  - **PC panel:** TowerInspect. Turn the PC to find its asset sticker.
  - **Case PC:** EvidenceBag. Drag items into the bag; sealing it saves the evidence.
  - **Spare PC:** SpareCheck. Press the power and check buttons.
- These are wired in `client/src/ui/panels/Devices.tsx`. The bench page is `/hands.html`.
- **World:** `client/src/world/Affordance.tsx` gives a hover glow and click dip. `DeskProps.tsx` adds keyboards, mugs, drawers that open, Daniel's badge, and phone receivers that lift.
- **Risk Walk find-help:** a warm glow appears after 25 s or on H, and a camera tip after 50 s.
- **Interviews:** `client/src/ui/Interview.tsx` shows the person in 3D facing you, with question choices, "Useful" markers and new facts saved into your notes. Your lines and theirs look different.
- **Look at screen:** Amina's and Daniel's monitors open the Desktop panel.

## Navigation model
- **Camera views:** `STATIONS` in `client/src/world/layout.ts`; `gotoStation(id)` in `client/src/world/Player.tsx`. The strip has keys 1–5.
- **One next step:** `nextTarget(v)` in `client/src/ui/HUD.tsx`. "Take me there" glides the camera there and then opens the target.

## Rules that must hold
- Design law: `~/Documents/YOUSOF-DESIGN-LAW.md`.
  - No status dots or tracked caps.
  - Mono only for raw data, and no banned fonts.
  - Motion settles, and reduced motion is respected.
  - Never use the word "demo" in copy.
- Fictional organisation and synthetic logs only. No real people's voices.
- Credit Claude Code honestly; never say the game was built with Kiro.
- No hosting or database cost without asking. No public posting without an explicit yes.

## Docs
- `README.md`: setup, how to play, credits.
- Pitch notes and the deck are kept outside the public repo.
- `docs/research/*`: gameplay, UI, usability walkthrough, game references, program structure.
- Voice lines: `client/public/assets/voice/` (manifest, CREDITS.md).

## Open items
- Play-test every lesson end to end (both variants, co-op), then run `npm run build` and `npm start`.
- `window.__sr` is only set under `import.meta.env.DEV`.
- Hot reload can stop camera switching until a full page reload (circular import between Affordance and Player). A normal page load is fine.
