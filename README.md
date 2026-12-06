# Signal Room

**Hands-on security training for new staff and IT trainees.** It runs as a short training week: seven lessons over four days, all in one fictional office. Each lesson teaches one skill one step at a time, checks your thinking with clear right/wrong feedback, and ends with points out of 100 so you can see yourself improve from try to try.

**Play it:** https://yousofselim.com/signal-room/ (desktop Chrome or Edge; Lesson 1 takes about 8 minutes)
**Walkthrough video:** [docs/video/signal-room-lesson1.mp4](docs/video/signal-room-lesson1.mp4)
**Pitch deck:** [docs/Signal-Room-pitch.pptx](docs/Signal-Room-pitch.pptx)

> Hackathon theme: *build a tool that helps someone spot, understand, or respond to a security risk.*
> Signal Room covers all three. The player **spots** a payroll scam, **understands** how far it got using real-style evidence, and **responds** at the right scope without shutting down the office.

## The training week

| Day | # | Lesson | You play | Time | You practise |
|---|---|---|---|---|---|
| 1 | 1 | Who opened the scam email? | IT trainee | 8 min | Finding out what staff did from the report, the PC's replay and interviews; bagging evidence; cutting off one PC; locking the attacker out; writing the incident ticket |
| 1 | 2 | Respond to the incident | IT trainee | 8 min | The same email on another Friday: a different outcome and sometimes a different person. Matching the response to the evidence, keeping payroll running |
| 2 | 3 | Find the risks in the office | Any member of staff | 6 min | Separating real risks from harmless look-alikes, rating them, choosing the fix and the owner |
| 3 | 4 | Stop an MFA push-bombing attack | IT on call | 5 min | Spotting prompt fatigue and responding in the right order |
| 3 | 5 | Catch a helpdesk phone scam | IT on call | 5 min | Seeing why a weak reset process beats strong sign-in |
| 4 | 6 | Trace a fake software download | IT on call | 5 min | Following a malicious download back to where it started |
| 4 | 7 | Respond to an unpatched VPN | IT on call | 6 min | Containing an exposed service without taking everyone offline |

You always play the IT trainee on call. What the staff did has already happened when the lesson starts: you uncover it from the evidence, then respond with your own hands. Marcus, the IT security lead, tells you what to do at every step, every move scores points, and the ending depends on what you did.

## What it feels like

- **Do it, don't pick it.** Lessons 1 and 2 are a path of ten hands-on steps: talk to Rin and Amina, watch what the file did on the PC, bag and seal the evidence, pull only the matching cable, remove the attacker's phone and sessions, delete the hidden inbox rule, purge the email from every inbox, and move Rin to a checked spare PC.
- **Keep a journal.** Press **J** at any time: the asset tag you read, every tag, PC name, device, session, IP address and domain from the records you opened, what each person told you, and what you did.
- **Write it up.** The case ends with an incident ticket, graded field by field against what you actually found and did.
- **Talk to people.** Interview the staff face to face, choose your questions, and see the useful lines marked and saved to your notes.
- **Use your hands.** Pull the right cable in the network closet, turn a PC round to find its asset tag, drag evidence into a bag and seal it, and press the spare PC's check buttons. Every drag also has a button or key.
- **Look closely.** Open desk drawers, check keyboards, and look at people's screens. If you're stuck in the risk walk, the thing you're missing glows.
- **See yourself improve.** The results show points per part, what you got right first time, what to learn, and how this try compares with your last one.

## How to play (30 seconds)

- **Pick a view** with the buttons at the bottom of the screen or the keys **1 to 5**, like switching security cameras.
- **Click** anything you see to use it.
- The card at the top left always says the **one next step**. **Take me there** moves the camera and opens the right screen.
- **J** opens your journal, **C** the case file, **H** gives a hint.

There's no aiming and no required walking. If you want to walk around, use W A S D or the arrow keys, and swipe or drag to look.

## Setup

Requires Node 20 or newer (tested on Node 26).

```bash
npm install
npm run dev            # game on http://localhost:5173, multiplayer server on :3000
```

Production build, served by one Node process:

```bash
npm run build
npm start              # http://localhost:3000
```

Tests (game engine, Risk Walk scoring, Risk Lab simulation, quick start):

```bash
npm test
```

## How it works

- **`shared/engine.ts`**: a deterministic, pure game engine (`createGame`, `applyAction`, `tick`, `viewFor`). It runs in the browser; the same engine can also run server-authoritative (the socket.io room code is kept but no longer offered in the game).
- **`shared/scenario/`**: the Payroll Friday incident (two variants: blocked, and compromised), the Risk Walk hotspots, and the story cards. The company policy lives in one config object, so a trainer can swap in their own reporting route.
- **`shared/sim/riskLab.ts`**: the attack-chain simulator behind Lesson 4 (controls, what-if re-runs).
- **`client/`**: React 19 with react-three-fiber for the 3D office, zustand for state, and plain CSS. Each panel (Mail, Security desk, Endpoint, Network closet, Spare PC, Phone) is a realistic but simplified version of a real work tool.
- **`server/index.ts`**: Express static server (plus socket.io rooms from an earlier two-player mode, no longer offered).

Everything is fictional: Merbau University, its people, domains and systems don't exist. Logs are synthetic, and no real malware, exploits or live targets are used. Lessons are grounded in public guidance from CISA, NIST SP 800-63B, NCSC, Microsoft incident-response guidance and MyCERT advisories. Sources are listed in `docs/research/threat-research.md`.

Completing a lesson is a training exercise, not a certification.

## Credits

- **Built with [Claude Code](https://claude.com/claude-code)** (Anthropic), an AI coding agent, used for code, research synthesis, writing and voice production under the team's direction. Kiro was not used to build this project.
- 3D models, textures, HDRI and sound effects are CC0 assets by Kenney, Quaternius, Nobiax/yughues, Poly Haven, qubodup, rubberduck and Unicae Games. See [`CREDITS.md`](CREDITS.md) and `client/public/assets/MANIFEST.md`.
- Voices were generated locally with open-source text-to-speech models. Engines and licences are in `client/public/assets/voice/CREDITS.md`. No real person's voice was cloned.
- Libraries: React, three.js, @react-three/fiber, @react-three/drei, @react-three/postprocessing, n8ao, zustand, Express, socket.io, Vite, Vitest and TypeScript.
- Fonts: Atkinson Hyperlegible (Braille Institute), Newsreader (Production Type), JetBrains Mono. All are SIL Open Font License.
