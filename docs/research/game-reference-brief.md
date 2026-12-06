# Game reference brief: one step at a time (6 Dec 2026)

Goal: Lesson 2 should feel like Duolingo plus Hacknet. Each screen has one instruction, one record with one highlighted fact, one check, and instant feedback. Duolingo facts come from `~/Documents/Tajweed/docs/research/2026-12-02-duolingo-deep-study/02-…md`. No game art is saved here, only links.

**What's there now (localhost:5173):** the open security desk shows about 25 things at once. That includes a 3×2 grid of tabs with subtitles, five incident meta fields, two-column evidence and a live-events table. Up to three "what next" voices compete: `SheetGuide`, `NextBar` and the tab `NextTag`. A wrong answer is small amber text, and findings are dropdowns.

## 1. Design rules

1. **One record on the desk; the rest folded away** (Papers, Please). [trailer 1:12](https://www.youtube.com/watch?v=_QP5X6fcukM&t=72s), [Rulebook](https://papersplease.fandom.com/wiki/Rulebook)
2. **Two panes: the subject on the left, one source on the right** (Orwell: profile and one document, three tool tabs). [screenshot](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/491950/ss_41885155e4509b08fc9f1d958c8d8818d296c29f.1920x1080.jpg)
3. **The key fact is a highlighted, clickable phrase** (Orwell datachunks go into a profile; Papers, Please joins a rule to a field with "DISCREPANCY DETECTED"). [Wikipedia](https://en.wikipedia.org/wiki/Orwell_(video_game))
4. **The instruction is one plain line in a fixed, bright spot** (Hacknet's Quick Reference: "Scan for adjacent nodes using scan"). [screenshot](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/365450/ss_182ebf5aa570fc0ad0d1d974d43137e858ddeb54.1920x1080.jpg), [trailer 0:13](https://www.youtube.com/watch?v=FgDmU7Pb96Y&t=13s)
5. **Tools unlock when the step needs them** (Hacknet's terminal stays locked during the tutorial; Papers, Please adds one rule per day). [Game Developer](https://www.gamedeveloper.com/design/designing-the-bleak-genius-of-i-papers-please-i-)
6. **Places are numbered cameras, and the current one is named** (FNAF). Keep the camera strip as it is. [StrategyWiki](https://strategywiki.org/wiki/Five_Nights_at_Freddy%27s/Controls)
7. **Check becomes Continue in the same spot, with a bottom feedback sheet** (Duolingo: title, correct answer, one button, quiet short sound; study 02 §A3–A4).
8. **Every answer explains why** (Google Phishing Quiz points out each clue; KnowBe4 shows the missed red flags on the spot). [ITPro](https://www.itpro.com/phishing/32825/google-quiz-challenges-users-to-identify-phishing-emails), [quiz](https://phishingquiz.withgoogle.com)
9. **Big conclusions are confirmed in batches** (Obra Dinn locks fates only in threes). Use this for the debrief, not for single checks. [Film Stories](https://filmstories.co.uk/features/exploring-return-of-the-obra-dinns-rule-of-three/)
10. **Progress is a count of things found** (Her Story's checker turns red boxes green). [Wikipedia](https://en.wikipedia.org/wiki/Her_Story_(video_game))
11. **One meter that moves with your actions, then a grade at the end of the day** (Not For Broadcast's audience meter). [Wikipedia](https://en.wikipedia.org/wiki/Not_for_Broadcast) I did not verify Do Not Feed the Monkeys.
12. **Question, then answer box, then check** (TryHackMe's "Answer the questions below"; Immersive Labs gives a briefing, then tasks of one type; HTB Academy section questions). [TryHackMe](https://tryhackme.com/room/hello), [Immersive Labs](https://support.immersivelabs.com/hc/en-us/articles/49482889206033-Task-Types), [HTB](https://help.hackthebox.com/en/articles/5297528-academy-modules-paths)
13. **The summary is several screens, each with one button, your own result first** (Duolingo, study 02 §B0).

## 2. The one-step model for Lesson 2

**The loop:** instruction → act → the record opens as the only focus card (older records shrink to one line) → its key line is highlighted → a check → the feedback sheet → Continue.

**Highlight:** one raw line in mono on a tinted band, joined by a line to its plain meaning. For example, `16:39 script RAN` → "The file ran on UA-1147."

| Step | Instruction | Check (✓ = right) | Feedback |
|---|---|---|---|
| Spot | "Open the security desk. Read the report, then open Mail records." | "Delivered to 7 Finance inboxes proves…" 7 people opened it · **it reached 7 inboxes, nobody proven to open it ✓** · it ran on 7 PCs | ✓ "Delivered only means it arrived. Opened and ran still need proof." ✗ "The mail system sees delivery, not what people did next." |
| Identify | "Talk to Rin, Amina and Daniel. Then name who opened it and where it came from." | "Two people remember it differently. What settles it?" whoever sounds surest · **Mail records showing who extracted it ✓** · the reporter | ✓ "Memories are leads; records are proof." ✗ "People misremember. Check the record." |
| Understand | "Opening isn't running. Click {first}'s PC and read what its security software saw." | "{first} opened it. Did it run?" yes, opening runs it · **only the endpoint record can say ✓** · ask if a window popped up | ✓ "Delivered ≠ opened ≠ ran. Only the endpoint agent saw it run." ✗ "Opening and running differ. The PC's own record decides." |
| Trace | "Read the ID sticker on the tower. Pick that same ID in Audit." | "A sign-in on {first}'s account is flagged. How do you check?" email them · **call the number in the staff directory ✓** · call the number in the email | ✓ "A callback uses a number you already trust." ✗ "An attacker may read that email or own that number. Use the directory." |
| Pin | "Open the case file. Pin the two records that show how this started." | **delivery + endpoint ✓** · report + live events · sign-ins only | ✓ "Delivery shows it arrived; the endpoint shows what it did." ✗ "Reports are leads. Pin system records." |
| Respond (ran) | "The file ran. Collect its evidence first, then cut off only port {port}." | pull the FLOOR-3 uplink · **collect triage, then isolate port {port} ✓** · isolate, then collect | ✓ "Collecting first keeps what the file did and its live connections. One port leaves everyone else working." ✗ uplink: "That cuts every desk on the floor." ✗ isolate first: "With the port off you can't pull the package remotely." |
| Respond (blocked) | "The file was blocked. Record that in Findings. Leave the PC online." | "Isolate the PC?" yes, to be safe · **no, record it and leave it online ✓** | ✓ "Isolating a clean PC only stops {first} working." ✗ "Nothing ran, so there's nothing to contain." |
| Respond (account) | "The attacker added a sign-in method. Lock them out." | reset password · **revoke sessions + remove their authenticator + reset password ✓** · disable the account for good | ✓ "Revoking ends live sessions, removing the method closes their way back, and the reset kills the old password." ✗ reset only: "Their session and authenticator still work." ✗ disable: "That locks {first} out too." |
| Recover | "Get {first} working: check the spare PC is healthy, then move them to it." | **health check passes ✓** · it has their files · nothing, it's a spare | ✓ "A spare is safe only once checked." ✗ "An unchecked spare can carry the problem across." |

Checks run only in the browser, allow two tries, and never block: after a second miss, show the answer and continue.

## 3. Layout spec

**Security desk:** at most 3 zones and 7 controls in view.
- **Top: step card.** "Step 3 of 7", the instruction, and Close. This is the only "what next" voice.
- **Centre:** the focus record.
- **Bottom: action bar.** One primary button (the step's action, or Check) plus a "Hint" link.
- **Tabs:** in guided play, show only tabs that have records or are next. Hide the rest rather than greying them out, and drop the subtitles.
- **Fold away:** incident meta, live events, raw log, and Severity pills (write "Medium priority" as words).

**Evidence card:**
1. Title and time on one line.
2. The highlighted key line.
3. One plain sentence.
4. "Proves" and "Doesn't prove", one line each. On Understand, "Doesn't prove" carries the highlight.
5. Pin.

## 4. Feedback and scoring

- **Feedback sheet:** slides up in 0.3 s (fades with reduced motion). It has a title ("Right." or "Not quite."), one "why" sentence, the correct answer if missed, and Continue in the same spot as Check. Fills are brand-tinted, not traffic-light dots, with a quiet sound.
- **Running count:** "Checks 4 of 6" in the step card, with no mid-lesson percentage.
- **End screens** (one button each):
  1. The outcome in words plus the score.
  2. "5 of 7 checks right", then each miss with its why.
  3. `Improvement.tsx` ("Better than last time: up 12 points", plus best so far).
  4. One thing to do differently at work.

## 5. Ten highest-impact changes, ranked

1. **One "what next" voice:** drop `NextBar` while `SheetGuide` shows, and drop the tab `NextTag` subtitles. Files: `client/src/ui/panels/Console.tsx`, `client/src/ui/common.tsx`, `client/src/ui/panels/Mail.tsx`.
2. **Check cards and the feedback sheet:** new `client/src/ui/StepCheck.tsx`, with the §2 data in `client/src/ui/guideText.ts`. Trigger it from the existing step-change detection in `Objective` (`client/src/ui/HUD.tsx`), and keep the count in `client/src/store.ts`.
3. **Key line on each evidence card:** a client `KEY_LINE` map by evidence id (E-MAIL-01, E-EDR-01, E-CORR-01, E-SIGNIN-01, E-AUTH-01) in `common.tsx`. Collapse the two columns to one line each.
4. **Step-gated tabs** in guided play (`Console.tsx`).
5. **Fold incident meta and live events** in the tutorial `Queue`, and write severity as words (`Console.tsx`).
6. **Feedback sheet replaces the amber text** in `IdentifyCard` and Audit's tag picker (`Console.tsx`).
7. **Rewrite the `soloTutorial` task strings** to the §2 wording and add "Step n of 7" (`shared/scenario/payrollFriday.ts`, text only; `HUD.tsx`).
8. **Account actions as an ordered strip:** Revoke → Remove method → Reset, once `unknownMethodVisible` is true. Fold "Disable account" behind a link (`Console.tsx` IdentityTab).
9. **Debrief split into 3–4 one-button screens** with batched check results (`client/src/ui/Debrief.tsx`, `Improvement.tsx`).
10. **Quieter case file in guided play:** show the suggested pin and the chain only, and fold the pinned list and log (`client/src/ui/CaseFile.tsx`). Turn the Findings dropdowns into chips with instant feedback (`Console.tsx`).
