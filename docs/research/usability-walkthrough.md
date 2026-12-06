# Usability walkthrough: research rules for the first two minutes

Written 6 Dec 2026 for the judging table: a forensics lecturer and an AWS architect, about two minutes each, hands on.
These are the rules the walkthrough was scored against. Each one can be tested by watching a first-time player.

## Rules

1. **One objective on screen, written as a verb plus a thing.** A player should be able to say what to do next within 3 seconds of a new screen appearing. Let them look the objective up again at any time.
   Source: Xbox Accessibility Guideline 109, Objective clarity. https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/109

2. **Plain words, short sentences, and nothing important in text alone.** Back up key facts with a visual cue: a highlight, an icon or a colour change.
   Source: Game Accessibility Guidelines, basic level (cognitive and motor). https://gameaccessibilityguidelines.com/

3. **Use the player's words, not the field's words.** Every term from the field (endpoint, EDR, triage, uplink, lure, session, audit) needs a few plain words beside it the first time it appears.
   Source: NN/g heuristic #2, Match between the system and the real world. https://www.nngroup.com/articles/ten-usability-heuristics/

4. **Recognition, not recall.** Do not make a player remember a fact from one screen (for example an asset tag) and type or choose it on another without showing it again.
   Source: NN/g heuristic #6. https://www.nngroup.com/articles/ten-usability-heuristics/

5. **Progressive disclosure: whatever is on the first screen reads as important.** Keep secondary tools (tabs, raw logs, pins, other camera views) hidden or collapsed until the step that needs them.
   Source: NN/g, Progressive disclosure. https://www.nngroup.com/articles/progressive-disclosure/

6. **Teach one new idea at a time, by doing it.** Introduce mechanics while the player uses them, not in a front-loaded block of text or a list of controls.
   Sources: Celia Hodent interview, PocketGamer.biz. https://www.pocketgamer.biz/interview/76630/celia-hodent-on-the-importance-of-cognitive-science-and-a-ux-framework-to-improve-your-game/ and GDevelop, "Text-based game tutorials don't work". https://gdevelop.io/blog/improve-game-tutorials

7. **Signpost the destination and frame the target.** Use light, framing and landmarks so the player always knows where they are heading. Never point at the wrong object.
   Source: Unity, Level design basics: guiding players without telling them. https://unity.com/blog/level-design-basics

8. **Give feedback and fade the scaffolding.** Confirm each correct action straight away and in words. Then cut the hand-holding step by step (worked example, then a hint, then no help).
   Sources: Vidaković et al. 2023, Two-part onboarding for game-based learning, Frontiers in Education. https://www.frontiersin.org/journals/education/articles/10.3389/feduc.2023.980881/full and a worked-examples serious-game study (cognitive load theory). https://ruomo.lib.uom.gr/bitstream/7000/1722/1/JOECR-21-0375-Accepted-version.pdf

9. **Hints come in layers, and each step corrects itself.** Make it impossible to be stuck: a stuck player escalates from a nudge to the exact action. The step text must always match the real state.
   Source: SANS cybersecurity labs (step-by-step workbook with self-correcting instructions and a layered hint system). https://sans.org/mlp/labs

10. **Beginner content is a separate, shorter track.** Ranges sort content by level, and level 1 assumes no security background. Ready-made scenarios get a one-press start, and building your own comes later.
    Sources: SANS Cyber Ranges. https://sans.org/cyber-ranges/ and Immersive Labs scenario catalog. https://support.immersivelabs.com/hc/en-us/articles/43710349894289-Immersive-Cyber-Range-Exercises-Scenario-Catalog

11. **Design gaps cost engagement in security sims.** An observational study of students playing CyberCIEGE linked drop-off to design weaknesses such as unclear goals and heavy reading.
    Source: Hagen, Irvine, Thompson (NPS, 2009), A preliminary study of barriers to engagement in CyberCIEGE. https://apps.dtic.mil/sti/pdfs/ADA513797.pdf

12. **The facts have to agree everywhere.** The same artefact must show the same size, count and time on every screen. A forensics reader will notice when they don't, and it erodes trust in all the evidence.
    Source: NN/g heuristic #4, Consistency and standards. https://www.nngroup.com/articles/ten-usability-heuristics/

## How to test at the table

- **3-second test:** on each new screen, ask "what do you do now?" A pass is a correct answer with no scrolling.
- **Count the competing elements:** every visible button, chip and panel that is not the current objective. Aim for no more than 3.
- **Jargon sweep:** read every string visible in Lesson 1 and the first steps of Lesson 2. Each field term needs a plain gloss nearby.
- **Two-minute budget:** title, then Lesson 1 report, then the Lesson 2 handover should take no more than 2 minutes, with 0 times stuck.
