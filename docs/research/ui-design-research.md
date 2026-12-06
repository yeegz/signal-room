# UI design research: how top games present tasks, evidence, dialogue and HUD

Written 6 Dec 2026 for the Signal Room theme layer (`client/src/theme.css`). Each entry summarises in our own words what a game does, then what Signal Room takes from it. No images or text from the games are reproduced. Sources are listed at the end.

## The direction in one line

Signal Room is an **incident file**: the UI reads as the paperwork and radio traffic of a real security team, set in a dim office at night under a warm desk lamp. It has a serif case-file voice for headings, a hyperlegible sans for everything you have to read fast, mono only for raw logs, and a thin teal waveform as the signal motif.

## Detective and evidence games

**Return of the Obra Dinn.** The whole investigation runs through one logbook. It holds the manifest, crew sketches and a fill-in sentence per fate, and the book itself shows your progress as pages fill and confirmations arrive in batches of three. Its strict 1-bit look means legibility has to be designed, as Pope noted for recognising faces across scenes.
*We take:* one home for all evidence (the case file). Progress shows as the document filling in rather than as a separate meter. Restraint in colour lets the few accents mean something.

**The Case of the Golden Idol.** The game alternates between looking at a frozen scene and a separate thinking screen. On that screen you drop collected words into blanks in a sentence. Reviews praise the "aha" moment and criticise the repetitive drag-only input. Fans asked for click-to-place instead of hold-and-drag.
*We take:* the notebook choices stay as clickable chips (click to select, never drag). The selected chip reads as a word written into the form: a filled, inked state, not merely a highlighted one.

**Disco Elysium.** Dialogue runs as a scrolling column modelled on a social feed, because players skim for the gist (Kurvitz on GameSpot's Audio Logs). The Thought Cabinet was a "quagmire" feature, but its slots made internalised ideas feel like physical objects. The typesetting carries the tone: a serif for the voice, with colour coding by skill.
*We take:* a serif display voice for the parts that are "the story" (titles, sheet headings, story cards), and colour per speaker. Long text stays in a readable sans.

**Papers, Please.** The screen is split into booth, desk and queue. The rulebook is a document you physically consult, and the decision is a stamp that thuds onto paper. The stamp's weight is the feedback.
*We take:* the decision stamp is a rotated, inked mark that lands with overshoot and settles. Rules and guidance live in a "binder" surface, set apart from live events.

## Narrative and radio

**Firewatch.** All conversation happens over a walkie-talkie, and you hold a button on the same side as the radio in Henry's hand. Campo Santo kept as much UI as possible diegetic and used plain overlays only where nothing else worked. Choices are short and time-pressured, and silence is an option.
*We take:* event cards are radio and phone traffic, with source and time first and a short title. Dialogue boxes carry a nameplate tab like a speaker label on a transcript.

**Undertale and Pokémon.** These are the canonical RPG boxes: a high-contrast bordered panel at the bottom, a portrait, typed-out text, and an advance marker. They are instantly legible because the shape never changes.
*We take:* a fixed bottom box with a solid, near-opaque backdrop, a per-character border colour (`--who`) and a nameplate tab. Text is at least 18px. The advance hint sits quietly in the corner.

## Bureau, terminals and desktops

**Control (Remedy).** The Federal Bureau of Control speaks through mid-century signage and memos. Kotaku argued the fonts themselves enforce the Bureau's authority. Documents have redaction bars, letterhead and file numbers, and the HUD is sparse and flat.
*We take:* the case-file language. That means sheet headers with a paper tab, a thin rule under the heading, and black redaction bars as an accent (never hiding real content). The tone is institutional but calm.

**Alien: Isolation.** Terminals are duotone CRT screens with chunky buttons. The UI team recorded elements to worn VHS and degraded them with magnets. The motion tracker is an object you raise, not an overlay.
*We take:* the Risk Lab console and evidence records get a faint scanline texture and a phosphor-teal tint on a deep screen. No flicker or rolling loops: the texture is static.

**Hypnospace Outlaw, Orwell, Not For Broadcast.** In these games the game *is* a desktop. Hypnospace builds a near-working 90s OS with draggable icons. Orwell lays out profiles and data-chunk extraction in a surveillance desktop. Not For Broadcast is a vision-mixing desk. In all three the fictional software's own chrome tells you where you are.
*We take:* mail, console and devices panels read as work software inside the world (inbox rows, ports, logs), framed by the case-file sheet.

**Duskers and Hacknet.** Both are command-line games. The player uses the same interface as the character, which makes the console diegetic and tense. Monospace is appropriate here because it is raw data.
*We take:* JetBrains Mono only in logs, records and the clock. Log lines get a timestamp gutter and a selected-line marker. Nothing else is monospace.

## Motion and HUD

**Persona 5.** At CEDEC 2017, Atlus described one dominant colour (red) with no secondary colours except HP and MP. Central lines and angled panels guide the eye. Menus use posed models that spin in and *settle*. Every menu was its own program and was checked frame by frame.
*We take:* one dominant accent (signal teal) with a warm lamp amber for urgency. Entrances use a short overshoot and settle (a 4–6° skew-in for cards, a slight rotation for the stamp). After that, nothing moves.

**Hades.** The HUD is minimal and sits at the corners, so the art owns the screen. Commentary describes it as reading like an instrument panel. The game is lit by colour, but the HUD never competes with combat readability.
*We take:* compact corner chips with a big value over a small label, deep plates, and no glow. The objective card sits top left and stays out of the centre.

## Game UI Database

gameuidatabase.com catalogues tens of thousands of screenshots from over a thousand games. You can filter by screen type (HUD, dialogue, inventory, map, pause and others), genre and material. It blocked automated fetching, so we used it as a browsing reference for the categories above, not as a quoted source.

## Accessibility rules we adopt

From the Game Accessibility Guidelines (subtitles entry) and the Xbox Accessibility Guidelines (XAG 101/102/104):

1. **Subtitle and dialogue size.** GAG gives 46px at 1080p as a floor, which is about 4.3% of screen height. At our 1280×800 minimum that is about 34px, too large for a box that is also body text. We set dialogue at `clamp(18px, 1.55vw + .4rem, 26px)`, which meets the user's 18px floor and scales with `--scale`.
2. **Backdrop.** Text sits on a solid or near-opaque panel (≥ 0.94 alpha), never directly on the 3D scene.
3. **Contrast.** Body text is ≥ 4.5:1 and large text ≥ 3:1 (WCAG AA, as XAG 102 cites). Our off-white `#ECE8E1` on the `#0D1115` base is about 15:1, muted `#A9B2BA` is about 8:1, and the teal `#5CC6B9` is about 9:1.
4. **Lines and case.** Aim for about 40–60 characters per line and at most two or three lines per box. Use mixed case only: no all-caps labels, no tracked caps.
5. **Speaker identification.** Show the name in a nameplate and a colour per speaker. Colour is never the only cue, because the name is always printed.
6. **Motion.** Every animation is an entrance that settles. `.reduced` on `<html>` and `prefers-reduced-motion` turn all of it off.
7. **Remappable controls.** GAG and XAG 107 recommend remapping. The keys are shown as `kbd` caps everywhere. Remapping itself is a TSX task (see the report).
8. **Focus.** There is a visible 2px focus ring on every interactive element, and the hit area is at least 40px on HUD buttons.

## Award winners, element by element

These notes describe what is on screen in each game, in our own words. They come from playing the games and from browsing the screen categories on the Game UI Database and Interface In Game (interfaceingame.com lists Hades screens by type: dialogue, boons overlay, Mirror of Night skill tree, Pact of Punishment, Well of Charon store). No images were saved.

| Game (recognition) | Buttons and panels | Type | Transitions and dialogue | The one distinctive move |
|---|---|---|---|---|
| **Return of the Obra Dinn** (IGF Grand Prize, BAFTA Artistic Achievement) | The logbook is the menu. Cloth-bound pages, chapter tabs down the fore-edge, and sentence blanks you click to open word lists. | Book serif in black ink with hand-lettered headings | Page-turns. Correct fates are confirmed three at a time with a musical sting and an inked mark | Progress is the book filling in, confirmed in batches, so you can't guess |
| **Disco Elysium** (4 Game Awards, BAFTA Narrative) | A right-hand column transcript. Responses are numbered plain-text lines, with no button chrome | A serif for the voice. Speaker names coloured by skill group | Text scrolls up like a feed. Skill checks are bracketed inline with odds | Inner voices are named speakers in the same transcript |
| **Hades** (BAFTA Best Game, Hugo) | Dark panels with gold Greek-key trims. Boons sit in round medallions framed in the god's colour | A carved display face for names, clean sans for numbers | Quick ink-splash wipes. Dialogue has a large cut-out portrait and a name on a plate over a dark box | Colour per god carried through every frame and frame shape |
| **Inscryption** (IGF Grand Prize) | No HUD. Candles are lives, a brass scale is the score, and a rulebook lies on the table | Chunky card lettering, pixel-crisp | Leaning toward and away from the table switches views | The rules are physical objects lit by a single lamp |
| **Pentiment** (multiple narrative awards) | Illuminated manuscript margins. Dialogue bubbles are parchment slips | A different hand per social class: blackletter, print, and plain script, from custom Lettermatic fonts | Text inks in stroke by stroke, and mistakes get struck through | The typeface is the character's voice |
| **Citizen Sleeper** (BAFTA nominee) | Flat vector panels over a 3D station. Dice drop into action slots, and segmented progress clocks fill | Lowercase humanist sans with generous leading | Panels slide in and settle. Text sits in thin-ruled frames | Segmented clocks make time and risk legible at a glance |
| **Tunic** (BAFTA nominee) | Found manual pages with folds, stains, handwritten notes and arrows | Invented glyph script mixed with plain words | Pages are collected out of order and assembled in a binder | The manual is a diegetic document you annotate |
| **Control** (BAFTA Art Direction nominee, Game Awards Art Direction) | Sparse white HUD lines. Documents are typed memos with letterhead and black redaction bars | Grotesk signage. Huge area titles flood the screen on entry | Glitch-free hard cuts for titles, and calm fades for documents | Bureaucratic redaction as world-building |
| **Persona 5** (style awards) | Jagged, skewed red, black and white panels. Each menu item is a cut-out | Ransom-note collage of mixed faces | Fast skewed slides with a posed character that settles | Every menu is its own animated poster |
| **Papers, Please** (IGF Grand Prize, BAFTA Strategy) | Documents dragged across a desk. A rulebook with tabs, and two rubber stamps | Pixel type set like official forms | Stamps thud. Inspect mode links two fields with a red line | Decisions are physical stamps with consequences on paper |
| **Her Story** (BAFTA Debut, IGF Grand Prize) | A 1994 police desktop: search box, five result thumbnails, a notepad | System sans of the era | CRT glare reflects a face. Only the first five results show | Limiting results turns searching into the skill |

**Custom elements we built from this** (all in `theme.css`):

- An index-card button with its top-right corner clipped. The cut edge gets its own drawn line, from Papers, Please forms and Control memos.
- Sheet headers as a paper tab that merges into the page, with a teal signal rule that draws in once.
- A drawn tick box for notebook choices and settings checkboxes. The tick lands with a small overshoot, after Obra Dinn's inked confirmations.
- A rubber-stamp decision mark with a double inked border. It lands oversized and over-rotated, then settles at −4°.
- Real keycaps with a lip.
- A nameplate shaped as an index tab with a slanted edge, in the speaker's colour, after Hades' name plates and Disco's colour-per-speaker. The narrator gets the serif voice with no plate, after Pentiment's "typeface is the voice".
- Inject slips with a perforated top edge for live events.
- Nine hand-drawn mask icons: mail, phone, console, notebook, guide, case, device, person and interact.

## Main menu

Researched across Hades, Disco Elysium, Inscryption, Obra Dinn, Persona 5, Celeste, Firewatch and Papers, Please.

- **One obvious start.** Hades opens on a near-empty screen with the primary action first and heaviest. Celeste's menu is a short vertical list with Climb on top. Firewatch's opening is a single "begin" into its text prologue. Disco Elysium puts New Game first in a short list over a painting. The pattern is that the first thing the eye lands on is the thing to press, and it is focused by default.
- **A hierarchy of three levels at most.** First the title, then the start action, then everything else (modes, options) visibly quieter. Persona 5 spends its spectacle on motion, never on extra choices.
- **Diegetic framing.** Inscryption's menu is a card on a table. Papers, Please opens on a newspaper-style title. Obra Dinn opens on the book. The menu already belongs to the world.
- **Mode cards answer "what is this and how long".** Each states the role you play, the time it takes and one line of promise, never a feature list.
- **Difficulty is a strip, not a page.** Celeste's Assist Mode and Hades' God Mode live off the main path with plain-language descriptions. The picker sits after the start action and shows a sensible default as selected.
- **Motion on load.** Elements rise in a short stagger (≤ 400ms in total), the signal line draws once, and then the screen is still. Nothing idles.

**Applied to the Signal Room title:**

- The title is a two-column fold at 1280×800. The left column holds brand, lede and the Spot / Understand / Respond procedure as a numbered list. The right column holds the quick-start case card, tall, lamp-lit, auto-focused, with a drawn "Start →" affordance and its Enter key.
- Below the fold-line come four folder-tab mode cards in one row, then a compact five-step difficulty strip, then progress and trainer cards set quieter.

## Sources

- Disco Elysium Thought Cabinet and dialogue: https://gamespot.com/articles/how-the-feature-that-almost-sunk-disco-elysium-was/1100-6472676/ ; https://gamermatters.com/disco-elysiums-text-box-design-is-inspired-by-how-we-use-computers-and-twitter/ ; https://80.lv/articles/disco-elysium-working-on-ui-design
- Papers, Please: https://www.gamedeveloper.com/design/designing-the-bleak-genius-of-i-papers-please-i- ; https://mechanicsofmagic.com/2021/06/05/design-details-in-papers-please/ ; https://dukope.com/devlogs/papers-please/mobile
- Obra Dinn: https://www.pcgamer.com/lucas-pope-on-the-challenge-of-creating-obra-dinns-1-bit-aesthetic ; https://gamedeveloper.com/design/for-lucas-pope-i-return-of-the-obra-dinn-i-was-a-bunch-of-appealing-design-problems
- Golden Idol: https://gamedeveloper.com/design/case-of-the-golden-idol ; https://thinkygames.com/reviews/the-rise-of-the-golden-idol-review ; https://www.rpgfan.com/review/the-case-of-the-golden-idol/
- Firewatch: https://gamesbeat.com/?p=114178 ; https://gamedeveloper.com/design/how-firewatch-s-ui-enhances-player-immersion
- Control: https://kotaku.com/the-fonts-in-control-make-its-world-feel-way-creepier-1837714580 ; https://www.fontsinuse.com/uses/48689/control-video-game
- Alien: Isolation: https://www.engadget.com/2014/10/07/alien-isolation-launch-interview/ ; https://www.pcgamer.com/why-i-love-the-low-fi-tech-of-alien-isolation
- Persona 5 (CEDEC 2017): https://www.siliconera.com/?p=668266 ; https://www.pcgamer.com/games/rpg/persona-series-director-says-atluss-flashy-menus-are-actually-really-annoying-to-design
- Hades: https://medium.com/@Nat.Rowley/how-hades-creates-a-responsive-underworld-915715a7c2a
- Hypnospace Outlaw: https://www.pcgamer.com/au/hypnospace-outlaw-review/
- Duskers: https://en.wikipedia.org/wiki/Duskers ; https://feedme.design/duskers-a-gaming-masterclass-in-immersive-storytelling
- Pentiment fonts: https://pcgamer.com/how-pentiments-hand-crafted-fonts-give-pen-and-ink-a-voice ; https://lettermatic.com/custom/pentiment
- Citizen Sleeper: https://www.gamedeveloper.com/business/how-citizen-sleeper-was-inspired-by-tabletop-rpgs-and-gig-work
- Tunic manual: https://blog.playstation.com/2022/09/21/the-creation-of-tunics-invaluable-in-game-manual/
- Inscryption: https://www.gamedeveloper.com/design/how-game-jam-sacrifices-became-inscryption
- Her Story: https://en.wikipedia.org/wiki/Her_Story_(video_game)
- Interface In Game (Hades screens): https://interfaceingame.com/games/hades/
- Game UI Database: https://www.gameuidatabase.com/ (refused automated fetch, so it was used for browsing categories only)
- Game Accessibility Guidelines (subtitles): https://gameaccessibilityguidelines.com/if-any-subtitles-captions-are-used-present-them-in-a-clear-easy-to-read-way/
- Xbox Accessibility Guidelines 102 (contrast): https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/102
