# Signal Room: interaction reference matrix

Date: 6 Dec 2026. This builds on `game-reference.md` (KTaNE, The Past Within, Operation: Tango, Hacknet, Papers Please, Obra Dinn) and does not repeat it. We borrow principles only. No assets, characters, layouts, jokes or wording are copied.

## Method

- Footage was downloaded at 360p (640x360; `-f "best[height<=480]"` returned 360p for every video) into a scratch folder outside the repo. Long videos were cut to the first 3 to 14 minutes with `--download-sections`.
- Frames were pulled with ffmpeg onto labelled contact sheets. Overviews were sampled at 0.1 to 0.5 fps. Key moments were then resampled at 1, 1.25, 2, 4 or 8 fps; the rate is given next to each timing. A timing written "≤125 ms" means the change happened between two neighbouring 8 fps frames, so that is the limit of what we can resolve.
- Audio: one pass of `silencedetect` (noise=-40 dB, d=1.5 s) on FNAF 0:10–2:40. Every other statement about sound is an **inference** from what is on screen and is marked as one.
- Frames saved for reference are in `frames/`. They are gitignored and are internal reference only.
- Labels: **W** means footage watched and frames inspected. **R** means we only read about it (store page, press material, general knowledge) and did not verify it in footage.

## Matrix

| Game | Source (kind) | Timestamps inspected | Observed mechanic | Signal Room adaptation |
|---|---|---|---|---|
| Job Simulator (Owlchemy Labs) | [Gameplay, Office Worker, HTC Vive](https://www.youtube.com/watch?v=jF6RzK50fDs) (W; the uploader adds a mixed-reality inset bottom-right) | 0:00–0:30 @1fps, 0:38–0:53 @2fps, 0:41–0:44 @8fps, 1:44–2:08 @1.25fps, 1:58.75–2:01.75 @8fps, 3:48–4:06 @1.67fps | A board shows the next step as a pictogram plus a "…WHEN READY!" line, so the player starts when they choose. A password sits on a sticky note on the monitor. The login answers at once with a joke ("GOOD ENOUGH!"), then a short hold. A held object turns cyan. | The tutorial runs at the player's pace from a board in the world. Credentials appear as props, then become the lesson. Every input gets a response straight away, then a short honest wait. Hover uses a teal tint. |
| Job Simulator | [Vive launch trailer](https://www.youtube.com/watch?v=8H9ieJk8AJ4) (W) | 0:00–1:28 @0.5fps, 0:24–0:28 @2fps | "PULL CHAIN WHEN READY!" with an animated arrow pictogram (it changes between 0:26.0 and 0:27.0). The same login beat as the gameplay video. | Instruction pictograms move, so they draw the eye without any text. |
| The Operator (Bithell Games) | [Kraken Gaming, no commentary](https://www.youtube.com/watch?v=LRhIN_H9wi4) (W) | 0:00–14:00 @0.1fps, 2:06–2:42 @0.5fps, 4:46–5:16 @1fps, 5:08–5:16 @4fps | Welcome document → incoming call card with ANSWER/decline buttons → the supervisor's chat teaches the "?" help button by asking you to click it → a tool unlocks → the first task is trivial ("Find my age") → you **click the objective, then click the fact on screen**, and a line joins the two and ends in a tick. | Our "pin a fact" works the same way. Answering the call becomes our phone mechanic. Help is taught by using it once. |
| Escape Simulator (Pine Studio) | [Stumpt, 4-player co-op](https://www.youtube.com/watch?v=gRdQ47R88R0) (W; the uploader cuts between players' views) | 0:00–8:00 @0.125fps, 0:34–0:56 @1fps, 0:48.5–0:50.5 @8fps, 2:02–2:26 @1.25fps | Hover gives a white outline, a white name pill at top centre and context key hints at top right (Grab/Look → Place/Deselect/Zoom). A held item shows a glowing ghost outline where it can go. Examine opens a full-screen close-up with an X. Lobby: room code, player list, "When all your friends are here, press play". | We use the same look-at highlight: outline, object name, verb hints. Placement shows a target. Our co-op lobby and "waiting for partner" screen follow this. |
| Operation: Tango | already covered in `game-reference.md` (W) | see that file | Split information, "no peeking" card, small "Press ◯ to activate" prompt | Reused for co-op; not re-watched |
| Five Nights at Freddy's (Scott Cawthon) | [Night 1, no commentary](https://www.youtube.com/watch?v=He6mjpuxBRc) (W) | 0:00–3:00 @0.2fps, full frames at 0:16 and 0:36 | Newspaper ad → "12:00 AM 1st Night" card → fixed desk view. Door and LIGHT buttons sit on the door frame. The camera map shows room names. "Power left %" and "Usage" bars. A **MUTE CALL** button appears only during the phone message. silencedetect found no silence of 1.5 s or more below -40 dB from 0:10 to 2:40, so there is a constant sound bed. | Physical controls sit on the object they act on. A skip/mute control appears only while audio is playing. Room names go on camera/network views. The resource meter becomes our "sessions active" count. |
| Firewatch (Campo Santo) | [Aug 2014 reveal trailer](https://www.youtube.com/watch?v=d02lhvvVSy8) (W) | 0:00–2:08 @0.25fps; palette from 0:20, 0:38, 0:48, 1:10, 1:13, 1:17 | Large flat-shaded shapes with layered values (dark foreground, middle ground, pale sky). Warm key light against cool shadow. Held items (map, typewriter page) fill the lower 40–50% of the frame with hands showing. | Palette and lighting notes are below. "Raise to inspect" framing for papers and tags. |
| INFRA (Loiste) | [Trailer](https://www.youtube.com/watch?v=ir2-1TMUZtU) (W) | 0:00–2:09 @0.33fps | A dark control room where only small round lamps and red LEDs carry the information. A CRT test card on a monitor. A label plate under a portrait. Evidence boards with tape and handwritten labels (these are trailer graphics). The photo/damage-report mechanic is **R only**; it does not appear in this trailer. | Our network closet: status lives in small lamps and asset tags on otherwise plain hardware. The labels are what make it readable. |
| Vacation Simulator (Owlchemy Labs) | [Launch trailer](https://www.youtube.com/watch?v=9io7Zkoyxcw) (W) | 0:00–1:28 @0.5fps, frames at 0:28 and 0:44 | The NPC bot wears a readable badge ("Efficiency Bot"). A "YOU LOSE — press any direction to try again" screen. A "Judge Me!" sign with an arrow invites the next action. | NPCs wear name and role badges. A failure screen always says how to retry. Signs point to the next step. |
| Hacknet | covered in `game-reference.md` (W) | see that file | Four-panel terminal, command echo | Our monitor software stays far simpler than Hacknet's. Cross-reference only. |
| The Operator trailer | search for an official trailer returned nothing relevant (see below) | n/a | n/a | Gameplay capture used instead |

## Deep game 1: Job Simulator

Source: https://www.youtube.com/watch?v=jF6RzK50fDs (VR capture). The bottom-right figure is the uploader's mixed-reality inset, not game UI.

**(1) Onboarding, 0:00–0:53.**
- 0:01–0:12 @1fps: the hub is a bright museum. Signs face the player: "INSERT CARTRIDGE", "DIRECTORY", "There is no SUCCESS without JOB". Job Bot (a floating CRT face) waits beside the cartridge machine. Nothing tells you how to move. The signs are the menu.
- 0:13–0:20: the player picks the "OFFICE WORKER" cartridge from a tray. Each cartridge's label art names its job. 0:19–0:20: it goes into a slot under a big "INSERT CARTRIDGE" sign. 0:27–0:29: the machine glows cyan and the level loads.
- 0:38–0:41 @2fps: the office appears. Job Bot hovers beside a large framed "HUMAN INSTRUCTION BOARD" that currently shows the logo. Cyan rings pulse under Job Bot.
- 0:41.0–0:44 @8fps: a printer on the desk ejects a sheet with a white puff, visible for about 0.5 s (0:42.50–0:43.00, 4–5 frames). By 0:43.25 the board reads **"TAKE PAPER WHEN READY!"** with a pictogram of the printer and paper. The step only moves on when the player takes the paper.
- 0:45.5–0:47 @2fps: the paper is a "WORK ASSIGNMENT — GET TO WORK! EMPLOYEE #1297 'HUMAN'". It is a real object you hold and read at chest height.

**(2) Discover → feedback: computer login, 1:44–2:08.**
- Before the action (1:51–1:55 @1.25fps): the monitor reads "WELCOME, EMPLOYEE #4812 / PLEASE TYPE YOUR PASSWORD / LOGIN". A yellow sticky note on the bezel says "PASSWORD: 101". The keyboard has just two huge keys, 0 and 1. All the information you need is inside one view.
- How you know it is interactive: the screen asks a direct question, the note answers it, and the keyboard has only two keys. Pressing a key puts an asterisk in the field. There is no glow or prompt; the affordance comes from shapes and words.
- Response timing (@8fps): the cursor is on LOGIN at 1:59.50. "LOGGING IN… GOOD ENOUGH!" is on screen by 1:59.62, so it answers within ≤125 ms. That screen holds until the desktop of app icons appears at 2:01.62, a hold of about 2.0 s. The player can keep doing things during the hold: they pick up the phone receiver at 2:00.12, and it tints cyan while held.
- Sound: inferred only (key clicks and a chime are likely, but not analysed).
- Completion: the desktop appears (EMAIL, PHOTOS, ABC, …). That is the invitation to open email next.
- The lesson: the security-relevant joke here (password on a sticky note) is played for laughs. **Signal Room can play the same prop straight, as a finding the trainee later notices.**

**(3) Redirect / new task, 3:48–4:06 @1.67fps.**
- 3:51.6: a new Job Bot (glasses) floats into view. 3:52.8–3:55.2: the instruction board changes to a titled panel, "Fresh Circuits", with a pictogram flow (input → ? ). The new task arrives on the same board as before, so the player already knows where to look.
- 3:55.8–3:59.4: a stamp/press device with a green highlight on its stamp pad. The player presses it, and the item goes into a box marked OUTGOING.
- 4:00.6–4:05.4: a drawer under the desk slides open to show résumés ("HIPSTER BOT"). The drawer is the next source of information, and opening it is the discovery.

**VR to desktop translation (Job Simulator).**
| VR action seen | Desktop KB+M equivalent for Signal Room |
|---|---|
| Reach and grab any object (hand collider) | Centre-screen reticle and look-at highlight. **E / left-click** picks up or uses. Only flagged objects respond, so there is no physics fiddling. |
| Bring a paper to your face to read it | Pick-up moves the item to a **framed "held" pose** at 45–55% of screen height (the Firewatch/Tango framing). Text is drawn as a DOM overlay at readable size. **Esc / right-click** puts it back where it came from. |
| Press physical keyboard keys | Click the monitor to **focus**: the camera eases onto the screen and the mouse becomes a cursor on the in-world UI. Typing goes into real input fields. |
| Pull a chain or take paper "when ready" | A **"Ready" affordance** on an in-world object, e.g. "Take printout (E)". The tutorial never moves on by itself. |
| Throw things for fun | Leave it out. Instead, a small "fidget" set (stapler, mug) gives harmless feedback without breaking the scene. |
| Head turn to see Job Bot | Spatial audio plus a short **edge pointer** when the source is off-screen (see the vocabulary). |
| Two hands at once | Leave it out. Every interaction takes one input. Holds use a hold-to-confirm key instead of two-handed manipulation. |

## Deep game 2: The Operator

Source: https://www.youtube.com/watch?v=LRhIN_H9wi4. The whole game is one desktop OS. There is no 3D desk in this footage.

**(1) Onboarding, 1:40–4:53.**
- 1:40–2:04 @0.1fps: boot log text, then a seal login screen, then "Loading…".
- 2:06–2:12 @0.5fps: the empty desktop, top bar "APPLICATIONS … E. TANNER 07:30". By 2:12 a notification card "Welcome to the FDI" has slid in at the right.
- 2:14–2:30: a WELCOME document is open. Red warning text sits between two warning triangles. "HOW DOES IT WORK?" is a simple flow diagram with six numbered steps. Reading is optional and can be scrolled.
- 2:38: **an incoming call card** (frame saved) in the right rail: portrait, name, "Director", IP, SECURE TRUE, STATUS "Incoming…", with green ANSWER and red decline. The top bar also shows a phone glyph and the caller's name. By 2:40 the call is connected and the card says "[ WELCOME ]".
- 4:46–4:53 @1fps (text read from the cropped chat panel): the supervisor teaches help by making you use it: "Whenever you're stuck… simply click on the '?' next to the objective. Go on and click on the question mark." The player's reply bubble "I need help." appears, then "Yes. Just like that." Then the new tool: "I'm giving you access to the Human Database." Then the task: "Solve my request. Find my age." Then how to answer: "When you find the answer, click on the objective and THEN select the answer on the screen."

**(2) Discover → feedback: pin a fact, 4:54–5:13.**
- 4:54–4:56 @1fps: the APPLICATIONS menu opens with grouped icons (System / Software / Files). The icons show a loading spinner for about 1 s and then appear. HumanDB is picked.
- 4:57–5:03: a HUMAN_DB window with one field, "Full name", and a Search button. The player types XAVIER SKINNER.
- 5:04–5:06: "Searching…" with a spinner for about 3 s (3 samples at 1fps). 5:07: a record with portrait, facts table and fingerprints.
- 5:08.75 @4fps: the player clicks the objective pill ("Find SKINNER's age") in the top bar. The whole screen **tints blue (select mode)** and "SELECT / CANCEL" appears bottom-right.
- 5:10.00: every window except the target dims hard.
- 5:10.75: a **vertical tether line** drops from the objective pill to the hovered field. Dashed brackets go round "42".
- 5:11.50: a **tick in a circle** appears where the line meets the window (frame saved).
- 5:12.50: back to normal. So: click objective → tint (≤250 ms) → line and brackets follow the cursor → tick shown for about 1.0 s → exit. The chat then carries on with the supervisor's next line.
- Sound: inferred (a chime on the tick is likely, not analysed).

**(3) Redirect / new task.** After 5:30 a black card, "FDI Headquarters, Washington, D.C.", marks a scene change. In 6:00–6:50 a second supervisor appears in the right rail, and the objective pill changes. By 7:20 a CCTV video player opens and green/red boxes mark regions (7:50–8:50). New tasks always come in through the same two channels: the **chat rail** and the **objective pill**. A call card announces each new person before they speak.

## Deep game 3: Escape Simulator (co-op)

Source: https://www.youtube.com/watch?v=gRdQ47R88R0. The uploader edits between four players' views. The "view Ash" box bottom-left is probably the uploader's overlay. Operation: Tango (in `game-reference.md`) is the voice-first co-op reference. This video is the "everyone shares one room" reference.

**(1) Onboarding, 0:00–0:48.**
- 0:00–0:24: the main menu lists Play Solo / Play Co-op next to a customisable avatar.
- 0:32–0:40 @1fps: the HOSTING screen shows a room code (5 letters) with a copy button, "Invite Friends", a numbered list of 4 players with avatar heads, the level picker, and the line "When all your friends are here, press play to start the game."
- 0:41–0:42: the loading screen shows the level title top-left over a blurred room, a cryptic hint line at the bottom, then "Waiting for other players…". A right-side legend appears: Pin Mode / Use / Examine.
- 0:43–0:48: everyone spawns together. Floating name tags (Price, Jazzy) sit over their heads. An **in-world countdown clock** hangs on the wall (14:57 → 14:53).

**(2) Discover → feedback: hover, grab, place, 0:48.5–0:56 and 2:02–2:26.**
- @8fps: the reticle reaches the chair at 0:49.12. By 0:49.25 there is a **white outline round the chair, a white "Chair" pill at top centre and a "Drag" mouse hint at top right**, all within ≤125 ms. At 0:49.88 the player looks away and all three disappear in the same frame.
- 0:50.38: hat → "Hat" pill, hints "Grab / Look". Once held (0:54–0:55) the hints change to "Place / Deselect / Zoom".
- 0:56: a "Token Found!" toast top-left, with one line of explanation.
- 2:02–2:08 @1.25fps: Examine. The tablet fills the screen centre with an X top-right to close it. The room stays dim behind it.
- 2:08–2:25: with the wrench held, the hint changes to "Use". The floor panel has a glowing red outline with a bolt icon and four screws. As each screw comes out, the pill changes to "Screw" (Grab). At 2:24.4 it reads "Floorpanel — Drag", and the panel lifts to show the compartment. Every sub-step renames the pill, which is how the player knows progress is being made.

**(3) Redirect / new task, 2:32–4:00.** A "Power System" wall panel shows a big PULL handle and hazard stripes (2:32–2:48). After it is pulled, the scene changes from red emergency light to normal blue-white light (2:56). That light change is the "next phase" signal. Later, a "Monitor" opens "CONSOLE LOGIN — HELLO CAPTAIN" (3:44) and then a "SECURITY CHECK" symbol grid (3:52–4:00). The new task is an in-world screen whose title says what it is.

## Lighter studies (short)

- **FNAF** (W, 0:00–3:00): the newspaper ad is a one-image premise. The night card then sets the time context. The controls are physical buttons labelled DOOR and LIGHT on the door frame. "MUTE CALL" appears top-left only while the recorded call plays, which is the clearest example we found of skippable instructional audio. silencedetect found no gap of 1.5 s or more below -40 dB from 0:10 to 2:40, so the room tone never stops. We take that: our office needs constant HVAC/keyboard room tone so silence never reads as a bug.
- **Firewatch** (W): see the palette below. The framing of held objects (1:08–1:17) is the model for "raise to read".
- **INFRA** (W trailer, mechanic R): plain infrastructure becomes readable through **lamps, plates and labels**, not geometry. Our closet switch needs port labels, an asset tag and link LEDs.
- **Vacation Simulator** (W trailer): bots wear name badges. The retry screen says the input in words ("Press any direction to try again"). Signs with arrows point at the next thing to do.
- **Hacknet** (W, previous study): cross-reference only. Do not copy its density.

## Firewatch-derived palette notes

Measured: median-cut quantisation to 6 colours on 160x90 downscales of single 360p frames (PIL). Percentages are pixel share.

| Frame | Dominant colours (share) | Note |
|---|---|---|
| 0:20 tower against sky | `#367ed5` 31%, `#4e99e6` 26%, `#364e84` 16%, `#cae1eb` 16%, `#92cae9` 7% | Saturated mid-blue sky. The cloud highlight is a pale blue-white, not pure white. Shadows go to blue-violet, not grey. |
| 0:38 forest, warm | `#d27110` 25%, `#3d1b0c` 20%, `#59270c` 18%, `#e79025` 10% | One-hue scene; values do all the work. |
| 1:13 lookout interior, typewriter | `#270f20` 25%, `#60292e` 23%, `#eaae71` 15%, `#c55437` 14% | Shadows are deep plum, never black. The warm key is lamp/sunset. |
| 1:17 held map, interior | `#142c3c` 26%, `#322b2c` 23%, `#8e5c35` 17%, `#455248` 13%, `#5ea09f` 12% | **Closest to our brief**: navy shadow, warm wood/hands, a teal exterior seen through the windows. |

What we take (principle, not colours): (a) shadows are a dark tinted colour (navy or plum), never neutral black. (b) One complementary pair: Firewatch is mostly warm with cool accents. **We invert it**: mostly cool slate with one warm accent (desk lamps, the employee's mug, the "verified" sticker). (c) Three value layers per shot: dark foreground furniture, mid-tone walls, bright windows or screens. (d) Big flat shapes with soft-edged silhouettes, so detail lives in labels and decals, not in geometry.

Proposed Signal Room starting values (derived, **not measured**): shadow navy `#1c2a38`, slate wall `#4a5a6a`, muted blue `#6f8fb0`, off-white `#e9ecef`, restrained teal `#3fa39a` (interaction and hover), lamp warm `#e8a86a` (no more than about 5% of any frame), alert amber `#e0a030`, and a red reserved for the isolation switch only.

## Signal Room interaction vocabulary (decisions)

1. **Look-at highlight.** When the reticle rests on an interactive object, a 2 px teal (`#3fa39a`) inverted-hull outline appears within 1 frame. Non-interactive props never highlight. The outline goes as soon as the reticle leaves. (Escape Sim 0:49.12–0:49.88; Tango 3:30.)
2. **Prompt text format.** Under the reticle: object name in sentence case, then one verb line, e.g. **"Phone · E Answer"**, at most two verbs ("E Use · Q Inspect"). It never says "Press to interact". The verb names the outcome. (Escape Sim name pill + hints; Tango "Press ◯ to activate".)
3. **Focus camera transition.** Pressing E on a monitor, phone or closet switch eases the camera over 350 ms (ease-out cubic) to a fixed framing with the object filling about 70% of the screen. Movement locks and a cursor appears. Esc or right-click eases back over 250 ms to the exact previous pose. Player-triggered, never forced.
4. **Drawer and tag inspection.** Drawers slide 0.25 s on E and stay open. A tag, sticky note or printout is raised to a held pose at 45–55% of screen height, and its text is a DOM overlay at a 16 px minimum. Q turns it over if the back has content. Esc returns it to the exact spot it came from. (Firewatch 1:17; Job Sim 0:46 paper; 4:00 drawer.)
5. **Monitor software navigation.** Every in-world screen is a small app with **one title bar naming the task** ("Mail: Payroll", "Session Manager") and at most 3 primary buttons. Clicks answer visibly within 100 ms (pressed state). Slow operations show a labelled 1–2 s wait ("Revoking sessions…") rather than freezing. (Job Sim 1:59.50 → 1:59.62 ≤125 ms, hold 2.0 s; Operator "Searching…" about 3 s.)
6. **Credential props are evidence.** Any password sticky note, badge or asset tag in the office is a real inspectable object. The trainee can later pin it as a finding ("credential exposed on desk"), turning Job Simulator's 1:53 joke into a lesson.
7. **Phone: incoming.** An incoming call lights the phone's small amber indicator, plays a ring from the phone's position, and adds a persistent caption chip top-centre: "Incoming call: Payroll Helpdesk (ext. 4410)". (Operator 2:38 call card; FNAF phone.)
8. **Phone: answer and replace.** Clicking the receiver (or E) answers. Lines play as voice with subtitles, and a "Skip line" key appears only while audio plays (FNAF "MUTE CALL"). Putting the receiver down ends the call, and the whole transcript is filed as a ticket in Call history. The caption chip turns into "Call logged" for 3 s.
9. **Isolation switch (hold to confirm).** The closet switch port has a red guarded toggle. Looking at it shows "Port 12 · WS-PAY-03 · Hold E to isolate". Holding E fills a ring round the reticle over 1.5 s. Releasing early cancels with no penalty. On completion the port LED goes from green blinking to amber steady, a relay click plays, and the closet monitor reads "WS-PAY-03 isolated 10:42". (INFRA lamps; KTaNE status light.)
10. **Talking to an NPC.** NPCs wear name and role badges (Vacation Sim 0:28). E on an NPC frames their upper body (same focus transition). Dialogue offers 2–3 written choices. No timer. Esc leaves and keeps your place.
11. **Pinning a fact.** In any document, chat or dialogue, facts that can be pinned have a dotted underline on hover. Clicking one draws a teal line to the open objective in the case board, which settles into a tick for 1 s, and the fact is copied as a card ("Sender domain: payro11-portal.net"). Pinning a wrong fact is allowed and costs nothing. It sits on the board until the player tests it. (Operator 5:08.75–5:12.50.)
12. **Attention direction, layered.** For a new event: (a) spatial sound from the source, (b) the object's own light (indicator, screen flash), (c) an edge-of-screen chevron only if the source is off-screen for more than 2 s, (d) a persistent caption chip saying what and where ("New ticket at IT desk"). An NPC on screen also turns and points. Nothing depends on one sense alone.
13. **Missed audio is recoverable.** Every spoken line, call and announcement is written to **History** (Tab), with timestamp and speaker. Captions are on by default. A player who was away from the desk loses nothing.
14. **Tutorial rhythm: demonstrate → try → fade → variation.** (a) The senior colleague or board demonstrates once ("watch: hover the sender name"). (b) The player does it on a harmless item, and the game waits with no timer ("…WHEN READY", Job Sim 0:43). (c) The next time, the prompt shows only the verb. After that, only the outline. (d) A variation follows (the same check on the real lure). Help is taught by having the player use it once (Operator 4:46–4:53).
15. **Mistake recovery.** A wrong action is answered in the world, not with a fail screen: e.g. isolating the wrong port shows "WS-RECEPTION isolated: printer queue stalled" and an NPC remark, then "Undo: Hold E on Port 9". Only the final debrief scores. Any blocked step says the retry input in words (Vacation Sim "press any direction to try again").
16. **Completion confirmation.** Each step ends with three signals: the object changes state (LED, screen title), a short sound, and a line in the checklist that strikes through with a tick. The next step's caption chip then appears. A step never completes silently.
17. **Objective display.** One objective pill at top-left ("Find who else received the email"). Clicking it or pressing J opens the case board. A "?" next to it gives a hint ladder: nudge, then where, then what. (Operator objective + "?".)
18. **Co-op lobby.** Host gets a 5-letter room code with a copy button. The guest picks a role card (Employee / IT Trainee). Before the room loads, both see "Talk to each other. You each see different things." (Tango 1:30; Escape Sim 0:32–0:42.)
19. **Co-op first exchange.** The first shared task is forced and tiny. The Employee reads the **asset tag on their own PC** (WS-PAY-03) aloud. The Trainee types or picks it in Session Manager, and both screens show the same title "WS-PAY-03" with a tick. Name tags over heads plus a "Partner is looking at: Phone" line in the corner keep each player aware of the other. (Tango shared panel title 0:49; Escape Sim name tags 0:44.)
20. **Phase change through light.** When the incident is contained, the office lighting moves from the alert grade (cooler, a slightly harsher top light) back to the calm grade over 2 s, and the room tone returns to normal. That change is the act break, with no banner. (Escape Sim 2:48 → 2:56 red to normal light.)

## Footage not accessed

- **The Operator official trailer**: YouTube search ("The Operator Bithell trailer" / "…launch trailer 2024") returned only unrelated or other Bithell titles. The gameplay capture above was used instead.
- **Job Simulator's very first boot**: the gameplay video starts already in the museum hub. Any first-launch calibration or tutorial before it was not seen.
- **INFRA's camera/damage-photo mechanic** and **Vacation Simulator's gameplay**: only trailers were watched, so those mechanics are R only.
- Nothing else was blocked. The first section downloads failed because of a shell quoting mistake on our side, not the source, and succeeded on retry.
