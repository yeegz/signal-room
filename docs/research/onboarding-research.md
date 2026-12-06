# Onboarding research: the first 60 seconds of Signal Room

Written 6 Dec 2026 for the hackathon build. Goal: a judge who has never seen the game should understand the stakes, their role and their first action within one minute, and should have *done* Spot / Understand / Respond within two.

## Principles, each with what we changed

### 1. Teach by doing, in a safe first space
Super Mario Bros World 1-1 teaches jumping, enemies and power-ups through level layout rather than text; the first Goomba is placed so the player has to jump ([Wikipedia, World 1-1](https://en.wikipedia.org/wiki/World_1-1); [Kottke](https://kottke.org/24/08/0045144-on-the-genius-design-of); [Medium analysis](https://medium.com/swlh/the-perfect-game-tutorial-analyzing-super-marios-level-design-92f08c28bdf7)). Half-Life 2's "pick up that can" teaches grab-and-throw while also setting up the world's oppression, rather than in a separate tutorial level ([Game Developer](https://gamedeveloper.com/design/-quot-pick-up-that-can-quot-storytelling-in-half-life-2); [Escapist](https://www.escapistmagazine.com/half-life-2-pick-up-the-can/)).
**Applied:** Stage 1 keeps the order *Amina (talk) → phone (use an object) → practice report (use the Report button on a harmless test) → ordinary claims form (not every email is a threat) → the lure*. The practice report is our "first Goomba": the player presses Report once in a harmless setting before it matters. Hints now say why the step exists ("IT sent a harmless test so you can try the Report button").

### 2. Lead with the stakes and the role, not the controls
Firewatch opens on plain text choices that set up who Henry is before the player walks anywhere ([GDC Game Narrative Review, Laks](https://media.gdcvault.com/gdc2018/GameNarrativeReview/Laks_GNR-James-Laks-Firewatch.pdf); [Film Stories](https://filmstories.co.uk/features/firewatchs-henry-and-tutorialising-narrative/)). Papers, Please day 1 starts with very few rules and lets the player read before the clock runs ([PC Gamer review](https://pcgamer.com/papers-please-review-1); [Papers, Please wiki](https://papersplease.fandom.com/wiki/Papers,_Please)).
**Applied:** `STORIES.*.intro[0]` now names the player, the deadline (17:00) and the job (spot, check, report) in one card. Every Stage 1 step keeps `freezesClock: true`, our version of "the clock waits until you call the first entrant".

### 3. Short text, shown in context, at the moment of need
The Game Accessibility Guidelines rank contextual in-game guidance above separate tutorials, and recommend letting players practise without failure ([GAG: contextual help](https://gameaccessibilityguidelines.com/include-contextual-in-game-helpguidancetips/); [GAG index](https://gameaccessibilityguidelines.com/?p=21)). Valve found many players skip on-screen text, so Portal leads through room layout and voice ([GDC 2008 Portal post-mortem](https://cdn.fastly.steamstatic.com/apps/valve/2008/GDC2008_PortalPostMortem.pdf); [Game Developer, Best of GDC](https://www.gamedeveloper.com/game-platforms/best-of-gdc-the-secrets-of-i-portal-i-s-huge-success)). Celia Hodent's onboarding talk covers the same limits of attention and memory ([GDC Vault, The Gamer's Brain Part 2](https://gdcvault.com/play/1022951/contactUs)).
**Applied:** 3 intro cards, each 35 words or fewer (was: 3 cards, one of them a wall of keys). Every `task` is 18 words or fewer, in the imperative, naming the on-screen object ("Click the centre security monitor", "Click the receiver").

### 4. Hints that escalate: nudge, then where, then exact action
Portal's chambers are built to point the eye before they explain ([Game Informer, making a test chamber](https://gameinformer.com/b/features/archive/2010/03/17/thinking-with-portals-making-a-test-chamber.aspx)), and Riot's onboarding pillars stress giving players just enough to keep momentum ([GDC Q&A, Lindsay Thacker](https://gdconf.com/news/gdc-speaker-qa-riots-lindsay-thacker-wants-improve-onboarding-everyone)).
**Applied:** Every `hints` triple is now ordered: [0] a reason or question ("Did the attachment actually run? Only the PC itself can say."), [1] a location ("Walk to {first}'s desk. The tower is under it."), [2] the exact action ("Click the tower (or press E)…"). "Press E" became "Click it (or press E)" because the build now supports clicking.

### 5. Name the skill you are teaching
Our theme asks for a tool that helps someone *spot, understand or respond*. A judge watching for two minutes should hear those words. Obra Dinn gives the player a single named tool and a single question per body, and keeps tips to a handful at the start ([PC Gamer review](https://pcgamer.com/return-of-the-obra-dinn-review); [Wikipedia](https://en.wikipedia.org/wiki/Return_of_the_Obra_Dinn)).
**Applied:** The lure step is titled **Spot it** in both modes. Stage 2 titles read **Spot → Understand → Understand: trace the source → Build the chain → Respond at the right scope → Recover**. Co-op titles start "Spot:" and "Understand:". `teaches` lines start with Spot / Understand / Respond so the title screen echoes the theme.

### 6. Make failure safe and say so
Celeste's Assist Mode text was revised so players are not told they are playing "wrong"; Thorson wanted players to move between difficulty levels "without judgement" ([Vice](https://www.vice.com/en/article/celeste-assist-mode-change-and-accessibility); [GAG on Celeste](https://gameaccessibilityguidelines.com/celeste-assist-mode)). Cyber tabletop exercises do the same: NCSC's Exercise in a Box is framed as practice for non-experts in a small group with a facilitator ([NCSC getting started](https://www.ncsc.gov.uk/section/exercise-in-a-box/getting-started); [overview](https://www.ncsc.gov.uk/section/exercise-in-a-box/overview)), and CISA's packages open with a facilitator briefing and give all players the same information at the same time ([CISA exercise brief template](https://www.cisa.gov/sites/default/files/publications/5-CTEPExerciseBriefSlideDeckTemplate%282020%29FINAL_508.pdf); [CISA Facilitator/Evaluator Handbook](https://www.cisa.gov/sites/default/files/publications/3%20-%20CTEP%20Facilitator%20Evaluator%20Handbook%20%282020%29%20FINAL_508.pdf)).
**Applied:** Card 2 says "Clicking the wrong thing and then reporting it is part of the lesson, not a failure." The lure's last hint says "If you already clicked, report that too." That is the single most important real-world behaviour, so we say it twice.

### 7. Put the first action on the last card
What Remains of Edith Finch teaches look and interact by having the player look down at a letter and open it, inside the fiction, with no separate tutorial ([Mechanics of Magic critical play](https://mechanicsofmagic.com/2021/04/29/critical-play-what-remains-of-edith-finch-3); [PC Gamer, the making of](https://www.pcgamer.com/the-making-of-what-remains-of-edith-finch)).
**Applied:** The last intro card ends with the first verb and object: "Start by clicking Amina." (solo) / "Employee: click Amina. IT trainee: click the handover note." (co-op). Controls are one line each and include "Tab lists everything" as the escape hatch.

### 8. In co-op, make the information gap the rule
Tabletop exercises assign roles up front and work through structured prompts together (NCSC, CISA above).
**Applied:** Co-op card 2 states the rule ("You cannot see each other's screen… Say what you see out loud"). Co-op tasks always label both roles ("Employee: … IT trainee: …") so each player can find their half of the line at a glance.

## First 90 seconds: storyboards

### First Day (solo)
| Time | Screen | Player does |
|---|---|---|
| 0–8 s | Card 1: "Friday, 16:24. Payroll closes at 17:00." You are Rin, day one; a lure is coming. | Reads, presses Next |
| 8–14 s | Card 2: safe to get wrong | Next |
| 14–22 s | Card 3: Look / Walk / Click / Tab / H. "Start by clicking Amina." | Next; sees Amina in front of them |
| 22–35 s | Step "First day": *Amina is beside your desk. Click her to say hello.* | Clicks Amina; clock frozen |
| 35–45 s | Step "Your desk phone": receiver blinking | Clicks receiver, reads, hangs up |
| 45–65 s | Step "Practise reporting": Mail on the monitor | Opens test message, presses Report |
| 65–75 s | Step "Everyday work": Hui Min's claims form | Sends it (legit mail is normal) |
| 75–90 s | Step **"Spot it"**: payroll email arrives | Expands sender, notices the lookalike domain; reaches for Report or the directory |

Presenter line at 75 s: "This is the Spot moment. Next you will see the same incident from IT, where you Understand and Respond."

### Two Desks (co-op)
| Time | Employee screen | IT trainee screen |
|---|---|---|
| 0–10 s | Card 1: two first days, one lure, 17:00 | same |
| 10–18 s | Card 2: you cannot see each other's screen | same |
| 18–25 s | Card 3: controls; "Employee: click Amina" | "IT trainee: click the handover note" |
| 25–45 s | Clicks Amina | Reads the handover note aloud (ext. 4431, similar asset tags) |
| 45–60 s | Answers the ringing phone | Phones 4431 and reads the welcome script |
| 60–80 s | Reports the practice message | Sees it land, presses "Thank and close" |
| 80–90 s | Sends Hui Min the claims form; then **"Spot it"** | Watches the Queue for the real report |

Presenter line at 60 s: "Neither of them can see the other's screen. The only way to solve this is to talk, the way a real employee and a real IT desk have to."

## What we did not change
No logic, ids, `doneWhen`, roles or clock behaviour. `client/src/ui/HUD.tsx` has its own fallback string for the lure step ("Something new") that sits outside this pass; worth aligning to "Spot it" if someone touches the HUD.
