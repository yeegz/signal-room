# Progressive disclosure audit (6 Dec 2026)

Goal: a 2-minute judge never gets lost or sees more than the current step needs. Builds on `onboarding-research.md`.

## Sources: the mechanic each one uses

1. **NN/g, Progressive disclosure:** two levels at most; the first screen shows only core options; staged (wizard) steps work when steps barely interact. https://www.nngroup.com/articles/progressive-disclosure/
2. **NN/g, Onboarding tutorials:** pull help at the moment of need beats push help; show help beside each step; easy to dismiss and re-find. https://www.nngroup.com/articles/onboarding-tutorials/
3. **Portal developer commentary:** overwhelmed testers led Valve to insert two chambers before a hard one; clutter was removed because it "interfered with the portal training"; early puzzles have one solution. https://theportalwiki.com/wiki/Portal_developer_commentary
4. **Papers, Please (Lucas Pope):** rules arrive day by day, and never via the bulletin on a day someone talks to you first: one channel at a time. https://www.gamedeveloper.com/design/designing-the-bleak-genius-of-i-papers-please-i- · https://www.npr.org/sections/alltechconsidered/2013/11/10/244413539/papers-please-puts-your-loyalty-sympathy-to-the-test
5. **Five Nights at Freddy's:** a fixed numbered camera map, the selected feed named, door and light controls kept apart. https://strategywiki.org/wiki/Five_Nights_at_Freddy%27s/Controls
6. **Return of the Obra Dinn:** fates confirm only in threes; the logbook stays quiet until enough is known. https://en.wikipedia.org/wiki/Return_of_the_Obra_Dinn · https://filmstories.co.uk/features/exploring-return-of-the-obra-dinns-rule-of-three/
7. **Hacknet:** the terminal stays locked until the tutorial unlocks it; the first action is one SCAN click. (Speedrun route, not a design source.) https://gist.github.com/Pastillage/60eebb34d18f877edfa887a4c071220b · https://fellowtraveller.itch.io/hacknet
8. **Duolingo:** one exercise per screen, Check then Continue in the same spot, a feedback banner, a top progress bar (secondary write-up). https://medium.com/usabilitygeek/ux-case-study-duolingo-ade986ec7450
9. **KnowBe4:** a point-of-failure page lists the missed red flags right after the click. https://blog.knowbe4.com/hubfs/KMSAT-PhishER-Education-University-Oklahoma-CS_EN-US.pdf
10. **TryHackMe rooms:** numbered tasks, each ending in one "Answer the questions below" block. https://tryhackme.com/room/hello
11. **Immersive Labs:** briefing first, then single-type tasks; beginner hints may name the exact action. https://support.immersivelabs.com/hc/en-us/articles/49482889206033-Task-Types

Shared rule: one channel and one action per step; reveal more only after the player uses what is on screen; fold the rest one level deep.

## Top 12 changes, ranked by impact on a 2-minute judge

1. **Lesson 1 opens on "Step 5 of 5".** quickStart pre-completes 4 steps, but `total` stays 5. In `HUD.tsx` Objective, render `tk-step` only when `v.stage !== 'stage1'`.
2. **The HUD shows everything during guidance.** In `HUD.tsx`, wrap `<EventFeed/>`, `<SpeedButton/>` and the List, Guide and Notebook buttons in `!v.tutorial.active &&` (Papers Please: one channel at a time).
3. **The lure shows 6 choices at once.** In `Mail.tsx` LureView, keep Report, Check with the Payroll Office and Open the attachment visible. Move the hotline, reply and ignore buttons into `<details><summary>Other things you could do</summary>`.
4. **The report form shows 8 checkboxes and a textarea.** In ReportForm, render `REPORT_FACTS.slice(0, 4)` and put the remaining facts and the textarea in a `<details>` called "More details".
5. **The console always opens on Queue.** In `Console.tsx`, use `useState<Tab>(() => { const n = nextTarget(v); return n && n !== 'case' ? n : 'queue'; })`.
6. **The endpoint panel gives two "Next step" signals.** In `Devices.tsx`, show `<NextTag/>` on "Collect triage package" only when `!v.tutorial.active`, and wrap `<EvidenceFrom sources={['subject.pc']}/>` in `<details><summary>Raw endpoint log</summary>`, because ProcessTree already shows those lines.
7. **Every record card shows the raw log first.** In `common.tsx` EvidenceCard, order the parts as `plain`, then establishes/does not establish, then `.records` inside `<details><summary>Show the log</summary>`.
8. **All 6 console tabs and their subtitles show from the start.** In `Console.tsx`, while the tutorial is active, filter `tabs` to those where `id === tab || id === next || count(SRC[id]) > 0`. Render `sr-soc-tab-s` only for the active tab (Hacknet: unlock as needed).
9. **The Audit filter takes 5 clicks.** In AuditTab, replace the `<select>` and Apply with four tag buttons, each calling `dispatch('CORRELATE_DEVICE', undefined, tag)`. The look-alike tags stay as the challenge.
10. **Pinning takes 3 clicks.** In `CaseFile.tsx`, when `step?.id === 'pin'`, the suggest button reads "Pin both records" and dispatches PIN for `E-MAIL-01` and `E-EDR-01`.
11. **Variant A's Respond step has no route.** "Take me there" goes to the switch, but the correct action is a Findings sentence. In ClosetPanel's NextBar during `respond`, add `action: 'It was blocked: record that'` that calls `dispatch('ASSESS', 'endpoint', 'blocked')`.
12. **The debrief dead-ends.** In `Debrief.tsx`, add a primary "Next: Lesson 3, find the risks" button (`st.startRiskWalk(v.difficulty)`). Skip the SkillRow when `off`, and drop the "Around the office" and "Case timeline" folds, which leaves 4.

## Step count and clicks

Lesson 1 defines 5 steps (welcome, phone, practice, work, lure). Starting from the menu, only `lure` is live. Lesson 2 has 6 steps. Click counts include "Take me there".

| Step | Min clicks | Flag |
|---|---|---|
| L1 lure | 3 (Take me there, Report, Send report) | over 2, though this is the lesson's core action; changes 3–4 keep it short |
| L2 spot | 2 | ok |
| L2 understand | 1 | ok |
| L2 trace | 5 (Take me there, Go to Audit, open select, pick tag, Apply) | **over 2**; changes 5 and 9 bring it to 2 |
| L2 pin | 3 | **over 2**; change 10 |
| L2 respond | 2 (B: Take me there, hold the port) | **variant A has no route**; change 11 |
| L2 recover | 3 (Take me there, Run health check, Move) | **over 2**: during guidance, make Move run `VERIFY_SPARE` and then `MOVE_TO_SPARE`, and show the health card |

The warm-up steps can't be reached from the menu: delete them or expose them as "Lesson 0".

## Detail by screen

**Menu (`Title.tsx`)**
- Drop `<span className="trn">TRN-0{l.n}</span>`, which is jargon.
- Render `learn` only when `isNext`, so the other lessons show their titles only.
- Remove the "Swipe or drag…" hint (ControlHint teaches it).

**HUD**
- PhaseBar: delete `<span>{x.what}</span>` so it shows names only.
- Ticket: delete `tk-id`, since the lesson name is already there.
- Hide "Skip guidance" when `v.stage === 'stage1'`; one misclick loses the guide.

**Lesson 1 and 2 steps**: see the table.

**Mail**
- Hide the Sent folder in stage 1 (`{!s1 && …}`) instead of disabling it.
- The banner and NextBar both point at the sender: shorten the NextBar to "Check who really sent this."

**Security desk console**
- Queue: cut `sr-inc-meta` to Severity and Status, and wrap "Live events" in `<details>` while the tutorial is active.
- Identity: keep Callback and Revoke visible. Fold Remove method, Reset and Disable under "More account actions".
- Findings: hidden by change 8 until the tutorial ends.

**Endpoint**
- Hide the asset `kv` rows once E-TAG is known; the plate shows the tag.
- Remove the "Endpoint protection: Installed, reporting" row.

**Network closet**
- Delete the `sr-switch` faceplate, or at least the unused P6–P8 sockets. It duplicates the port rows underneath.

**Spare PC**: see recover above.

**Phone**
- Render the staff directory only when `v.stage1.lureSeenAt`. During the phone step it competes with "Pick up".

**Case file**
- Show `kc-state` only for non-`unknown` steps; eight "Unknown" labels are noise (Obra Dinn: quiet until confirmed).
- Hide the "Case log" fold while the tutorial is active.

**Debrief**
- See change 12.
- Move Record ID and Date into the downloaded JSON only.
- Drop the 3 `em` tick marks from `rec-bar`.

**Design law**: no change adds status dots, tracked caps, loops or fonts.
