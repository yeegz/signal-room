# Signal Room: threat coverage

> Signal Room helps new employees practise their first cybersecurity incident before it happens at work.

Hackathon theme: *"Build a tool that helps someone spot, understand, or respond to a security risk."* This file maps every threat family to what is playable today and what is still a spec. I checked it against the code on 6 Dec 2026: `shared/engine.ts`, `shared/scenario/*.ts`, `shared/sim/riskLab.ts`, `shared/content/threatLibrary.ts`. The sources behind it are in `docs/research/`.

---

## 1. Theme test

Every mission has three beats, SPOT → UNDERSTAND → RESPOND. The debrief scores each one separately.
- **Spot:** a person notices something: a lookalike sender, a sticky note, an alert.
- **Understand:** they gather enough evidence to say what happened *and what is still unknown*. Every evidence record lists what it `establishes` and what it `doesNotEstablish`.
- **Respond:** they act at the right scope and see what that action cost the office.

**Demo path that makes the theme visible (about 2 min, solo, Variant B):**
1. Rin, on her first day, gets "Updated December payroll schedule" from `merbau-payrol1.example` (**encounters the risk**).
2. She expands the sender, calls the Payroll Office from the directory, and presses Report, even after clicking (**spot, report**).
3. As Arif, the IT trainee, the player reads the delivery record and then the endpoint record. "Delivered" is not "ran". Filtering the audit by asset tag links the PC to session S-7Q2 (**understand**).
4. Arif isolates only port P2 or P3, revokes sessions, and removes authenticator SM-A155F (**respond proportionately**).
5. The debrief shows the attack chain, what stayed unknown, and what the response cost: "Isolated the wrong PC", "Backup paused". If SM-A155F was left in place, the attacker signs back in (**why it mattered**).

---

## 2. Coverage matrix

**Status legend**
- **Playable (solo + co-op):** Payroll Friday, in both stories.
- **Playable (Risk Walk):** detective walk, 14 hotspots.
- **Playable (Risk Lab simulation)\*:** \*The simulation core is in `shared/sim/riskLab.ts`, with 8 threats, 15 controls, 12 responses and 22 tests. It is wired as Lesson 4 on the training menu (`screen: 'lab'`, `client/src/ui/RiskLab.tsx`): compose → spot → understand → respond → results with what-if.
- **Planned (spec in CAMPAIGN.md):** no code yet.
- **Backlog (not yet specified):** researched, but there is no spec yet.

| Threat | Research source (publisher, date, link) | Learner & role | What they SPOT | What they must UNDERSTAND | RESPONSE practised | Gameplay interaction | Observable outcome | Status |
|---|---|---|---|---|---|---|---|---|
| **1a. Email phishing (payroll lure with attachment)** | Microsoft Threat Intelligence, 5 Nov 2026, [Q3 email report](https://www.microsoft.com/en-us/security/blog/2026/11/05/email-threat-landscape-q3-2026-trends-and-insights/); MyCERT via The Star, 13 May 2026, [boss impersonation](https://www.thestar.com.my/tech/tech-news/2026/05/13/mycert-warns-of-039boss-impersonation039-scam-email) | Employee (Rin); IT trainee (Arif) | `payrol1` (digit one) domain, urgency, hotline number inside the mail, unexpected zip | SPF/DKIM/DMARC passing only proves the lookalike owns itself. Delivered ≠ opened ≠ ran | Verify via the directory, report (including after a click), purge from 7 inboxes | Mail client, sender details, directory call, report form with fact picks; Mail console `PURGE_LURE` | Employee score lines; E-MAIL-02 shows who else opened it | Playable (solo + co-op) |
| **1b. QR-code phishing** | PDRM via The Star, 3 Sep 2026, [scan artists](https://www.thestar.com.my/news/nation/2026/09/03/watch-out-for-scan-artists-public-urged); Microsoft, 5 Nov 2026 (12.1M QR attacks), link above | Employee | QR sticker pasted over the IT poster (Walk); QR in a parking-permit PDF (Lab) | The QR hides the real link; a personal phone sits outside work protections | Report to IT; never enter OTPs after scanning | Walk: notebook verdict, category, severity, fix. Lab: pick signals, entry point, responses | Risk register row (3×3 = 9, Medium); Lab "what-if" chain | Playable (Risk Walk); Playable (Risk Lab simulation)\* |
| **1c. Impersonated IT support (call to the employee)** | CISA/FBI AA23-320A, 16 Nov 2023, rev. 29 Jul 2025, [Scattered Spider](https://www.cisa.gov/news-events/cybersecurity-advisories/aa23-320a) | Trainee hears it from the subject | "IT" rang a mobile asking for the code on the phone | An attacker with a live session is trying to talk past MFA | Cut the session and method; call back through the directory | Live event `EV-FAKE-IT-CALL` (difficulty 4+, Variant B, only while the attacker is active) | Event only fires if S-7Q2 is still alive, so a fast response prevents it | Playable (solo + co-op) |
| **1d. Chat/SMS lure (fake portal harvesting login codes)** | MyCERT, 22 Nov 2026, [MA-1513.112026](https://www.mycert.org.my/portal/advisories?id=431fab9c-d24c-4a27-ba93-e92edafdefa5) | Employee | n/a | n/a | n/a | No message channel other than Mail exists yet | n/a | Backlog (not yet specified) |
| **2a. Credential theft → stolen session → account takeover** | Microsoft, 9 Sep 2026, [passkey-themed social engineering](https://www.microsoft.com/en-us/security/blog/2026/09/09/passkey-themed-social-engineering-leads-identity-cloud-compromise/); Microsoft Learn, updated 5 Dec 2026, [compromised account](https://learn.microsoft.com/en-us/defender-office-365/responding-to-a-compromised-email-account) | Trainee; employee confirms by callback | Risky sign-in from an unregistered Windows device at 203.0.113.77 | A risk flag means "unusual", not "malicious". Token replayed 25 s after theft; a password reset alone does not end a session | Revoke sessions, remove the unknown method, reset the password, remove inbox rule "RSS" | Identity, Audit and Trace consoles; `CALLBACK`, `REVOKE_SESSIONS`, `REMOVE_AUTH_METHOD`, `REMOVE_INBOX_RULE` | If the method is left, `EV-ATTACKER-RETURNS` (session S-9D4) costs −10; chain strip fills in | Playable (solo + co-op); AiTM variant Playable (Risk Lab simulation)\* |
| **2b. Weak credential hygiene** | NIST SP 800-63B-4, Aug 2025, [link](https://pages.nist.gov/800-63-4/sp800-63b.html); CIS Control 5 v8.1, [link](https://www.cisecurity.org/controls/account-management) | Employee doing the Risk Walk | Password on a sticky note; shared admin password note; unlocked unattended PC | Exposed equals compromised: change it, don't just hide it | Pick the right fix and owner (IT / me) | Notebook entry per hotspot | Ratings 20 / 20 / 16, High, due Today | Playable (Risk Walk) |
| **3a. Malware from an attachment** | Microsoft, 5 Nov 2026 (payload attachments), link above; Microsoft Learn, [device response actions](https://learn.microsoft.com/en-us/defender-endpoint/respond-machine-alerts) | Trainee | Endpoint record: A "BLOCKED before launch"; B "UNTRUSTED · RAN" under the legacy exception FIN-LEGACY | A vanished file means quarantine (A) or self-deletion (B). Volatile evidence is lost on isolation | Preserve evidence, then isolate one port; move the user to a *verified* spare | Inspect the tower, `PRESERVE_EVIDENCE`, hold E on a closet port, `VERIFY_SPARE` → `MOVE_TO_SPARE` | `EV-BEACON` (password store read) if the port is left online; a move to an unverified spare is refused | Playable (solo + co-op) |
| **3b. Fake updates / trojanized downloads / infostealer** | Microsoft Security Research, 3 Nov 2026, [fake-download campaign](https://www.microsoft.com/en-us/security/blog/2026/11/03/fake-download-campaign-uses-trojanized-installers-deliver-monetization-payloads/); Microsoft, 21 May 2025, [Lumma](https://blogs.microsoft.com/on-the-issues/2025/05/21/microsoft-leads-global-action-against-favored-cybercrime-tool/) | Employee (intern) and trainee; developer (Lab) | Loud fan, proxy flags residential IPs; unsigned program running from a user folder | "It works" is not "it's clean"; a SYSTEM scheduled task is persistence | Isolate, collect a package, revoke browser-held sessions | Lab: `infostealer-download`, preset "Fake software download on a dev laptop" | Lab chain and what-if; mission spec has an "uninstall and close" trap | Planned (spec in CAMPAIGN.md: *The Download*); Playable (Risk Lab simulation)\* |
| **4a. Worm via compromised dependency** | Microsoft Security Research, 4 Aug 2026, [ChainDrop](https://www.microsoft.com/en-us/security/blog/2026/08/04/chaindrop-supply-chain-compromise-anatomy-self-propagating-worm/) | Developer and trainee | `@merbau/forms` 2.4.1 published at 03:12 by Daniel's token | Worm vs stolen-key lateral movement vs common-source exposure; network isolation fixes none of them | Freeze publishing, revoke the token, pin the version, rotate from a clean machine | Spec: lockfile diffs, publish log, CI logs | Spec: isolating the subnet does nothing because builds keep pulling the bad version | Planned (spec in CAMPAIGN.md: *Chain Reaction*) |
| **4b. Removable-media spread** | MITRE ATT&CK [T1091](https://attack.mitre.org/techniques/T1091/), read 6 Dec 2026 | Employee | USB stick on the floor by the entrance | Plugging it in to "find the owner" is the attack | Hand it to IT unplugged | Walk hotspot `usb-drop` | 3×5 = 15, High | Playable (Risk Walk) |
| **4c. Lateral movement with a stolen login** | CISA et al., Sep 2023, [#StopRansomware Guide](https://www.cisa.gov/stopransomware/ransomware-guide) | Trainee | RDP logon to FIN-FS-01 from a payroll PC after midnight | Segmentation decides whether this stage happens | Isolate the segment, preserve evidence | Lab `ransomware-precursor`, "Spread to file server" stage | Firewall deny shown when segmentation is on | Playable (Risk Lab simulation)\* |
| **5. Injection in a new website feature** | OWASP, 2025, [A05:2025 Injection](https://top10.owasp.org/2025/A05_2025-Injection/); [A01:2025](https://top10.owasp.org/2025/A01_2025-Broken_Access_Control/) | Developer (Daniel); trainee reviews | "Search for D'Cruz shows a database error"; WAF hit `' OR '1'='1` | A legitimate apostrophe proves unescaped SQL; `sort` needs an allow-list | Parameterise the query, ship behind a disabled flag, test on staging only | Spec: code review + controlled tests. Today Daniel's release request is only a distraction in Payroll Friday | Spec: "strip quotes" fix fails on D'Cruz and Orlando | Planned (spec in CAMPAIGN.md: *Release Gate*) |
| **6. Exploited internet-facing service** | CISA, 27 Nov 2026, [KEV GeoServer](https://www.cisa.gov/news-events/alerts/2026/11/27/cisa-adds-three-known-exploited-vulnerabilities-catalog); CSA, 29 Nov 2026, [analysis](https://labs.cloudsecurityalliance.org/research/csa-research-note-geoserver-kev-rce-chains-20261129-csa-styl/); CISA, 23 Sep 2025, [AA25-266A](https://www.cisa.gov/news-events/cybersecurity-advisories/aa25-266a) | Trainee; events staff | Advisory says "fixed five weeks ago, now exploited"; oversized POST to a VPN at night (Lab) | A patch closes the door but doesn't tell you who came in; no log match is not clearance | Preserve, move behind VPN, block egress, restore from a backup that *predates* probing | Lab `exploited-service`, preset "Unpatched VPN appliance" (difficulty 4, attacker pivot) | Spec: tier-5 revision when a late egress log appears | Planned (spec in CAMPAIGN.md: *Map Offline*); Playable (Risk Lab simulation)\* |
| **7. Ransomware, data theft, recovery** | CISA, Sep 2023, guide above; FBI IC3, 2026, [2025 report](https://www.ic3.gov/AnnualReport/Reports/2025_IC3Report.pdf); NIST, Apr 2025, [SP 800-61r3](https://csrc.nist.gov/pubs/sp/800/61/r3/final) | Employee and trainee | Mass renames + ransom note; backups deleted with no change ticket | Encryption is the last step; data may have left first | Isolate and keep powered; preserve *before* restore; PDPA assessment | Lab `ransomware-precursor`; Payroll Friday has backup BKP-FRI-1644 as noise | Lab: −10 if restore comes before preserve. Payroll Friday: pulling FLOOR-3 pauses the backup (−15) | Planned (spec in CAMPAIGN.md: *Locked Out*); Playable (Risk Lab simulation)\* |
| **8a. Unsafe sharing / exposed sensitive data** | PDP Commissioner, 2024, [Act A1727](https://www.pdp.gov.my/ppdpv1/wp-content/uploads/2024/11/Act-A1727.pdf); PDPA s.9 via [LawPlayer](https://lawplayer.com/my/article/act-709/s-9) | Employee (Walk); trainee (spec) | Payslips left in the shared printer; "anyone with the link" share (spec) | Volume says nothing about intent; check the change record and allow-list | Collect and report (Walk); revoke the link, preserve logs, involve HR/legal (spec) | Walk hotspot `printer-payslips`; decoy `backup-notice` | 4×3 = 12, Medium; decoys cleared count as accuracy | Playable (Risk Walk); Planned (spec in CAMPAIGN.md: *The Quiet Export*) |
| **8b. Excessive permissions / default credentials / physical access** | CISA, 15 Dec 2023, [default passwords](https://www.cisa.gov/news-events/alerts/2023/12/15/cisa-secure-design-alert-urges-manufacturers-eliminate-default-passwords); NIST SP 800-53r5 PE-3, [link](https://csrc.nist.gov/pubs/sp/800/53/r5/upd1/final) | Employee | Default switch login, shared admin note, propped closet door, paused updates on the spare | Who owns the fix (IT / Facilities / manager) | Correct fix + owner | Walk hotspots | Ratings 15 / 20 / 12 / 9 | Playable (Risk Walk) |
| **A1. Malicious OAuth app consent (illicit consent grant)** | Microsoft Learn, updated 5 Dec 2026, [Detect and remediate illicit consent grants](https://learn.microsoft.com/en-us/defender-office-365/detect-and-remediate-illicit-consent-grants); MITRE ATT&CK [T1528](https://attack.mitre.org/techniques/T1528/) v1.5, modified 12 May 2026 | Employee consents; trainee remediates | "Consent to application" in the audit, app with mail read/write | Password reset and MFA *don't* remove an app's access | Revoke the grant / remove the assignment; review consents | None yet | n/a | Backlog (not yet specified) |
| **A2. Leaked developer secrets (tokens in repos or on disk)** | GitHub Docs, [secret scanning](https://docs.github.com/en/code-security/secret-scanning/introduction/about-secret-scanning) and [push protection](https://docs.github.com/en/code-security/secret-scanning/introduction/about-push-protection) (no page date; read 6 Dec 2026); ChainDrop, above | Developer | Publish token in `.npmrc`; a push-protection bypass alert | Rotate first; scrubbing history is optional once revoked | Revoke and rotate from a clean machine | Spec: the token theft drives Chain Reaction. A repo-leak scene isn't specified | n/a | Planned (spec in CAMPAIGN.md: *Chain Reaction*, token part only) |
| **A3. MFA fatigue / push approval** | MITRE ATT&CK [T1621](https://attack.mitre.org/techniques/T1621/) v1.2, modified 24 Oct 2025; CISA, 31 Oct 2022, [number matching](https://www.cisa.gov/news-events/alerts/2022/10/31/cisa-releases-guidance-phishing-resistant-and-numbers-matching) | Exec assistant (Lab); trainee | Burst of denied prompts, then one approval; a new phone on the account | Number matching stops spam but not AiTM; a denied push means the password is known | Revoke sessions, remove the method, reset the password | Lab `mfa-fatigue`, preset "Push bombing at 2 AM". Attacker-registered method SM-A155F is in Payroll Friday B | Lab what-if: with number matching on, this step fails | Playable (Risk Lab simulation)\*; registered-method part Playable (solo + co-op) |
| **A4. Helpdesk social engineering (caller gets an MFA reset)** | NCSC UK, 4 May 2025, [retailer incidents](https://www.ncsc.gov.uk/blog-post/incidents-impacting-retailers); CISA AA23-320A, above | Helpdesk analyst (Farid, Lab) | Caller ID not in the directory; reset ticket with no callback noted | Security keys don't help when the *reset process* is the weak point | Callback to the directory number; refuse phone resets | Lab `vishing-helpdesk`, preset with live event `vip-pressure` | Lab chain: 4,312-row payroll export if the reset succeeds | Playable (Risk Lab simulation)\* |

---

## 3. Separate events need separate evidence (Payroll Friday)

The chain strip comes from `chain()` in `shared/engine.ts`. A link turns **established** in Variant B, **ruled out** in Variant A, and stays **unknown** until the record that proves it is read. At difficulty 4–5, the records marked † arrive 90 s later.

| Event | Record that proves it | Variant A (blocked attempt) | Variant B (compromise) | Does **not** prove |
|---|---|---|---|---|
| Delivered | E-MAIL-01 delivery record (16:31:04) | 7 Finance inboxes, not flagged | Same | That anyone opened it |
| Opened | E-REPORT-01 report, E-MAIL-02 openers, or E-TALK-SUBJECT | Only the subject extracted the zip | Same | That the file ran |
| Executed | E-EDR-01 endpoint agent | "BLOCKED before launch", quarantined (link ruled out) | "UNTRUSTED · RAN", cookies read, beacon to 198.51.100.23 | That the stolen session was used |
| Credentials / token captured | E-CORR-01 device correlation (filter the audit by asset tag) | No credentials or cookies left the PC (ruled out) | 6 KB upload, then the token replayed from 203.0.113.77 25 s later | Whether other PCs were affected |
| Session used | E-SIGNIN-01, plus E-CORR-01 / E-AUTH-01 / E-AUDIT-01 in B; plus E-CALLBACK in A | The flagged 16:41 sign-in is the registered iPhone, confirmed by callback | Session S-7Q2 from an unregistered Windows device | Who held the phone (A); a flag alone (B) |
| Persistence | E-AUTH-01† sign-in methods (from 16:46) | No changes in 30 days (ruled out) | S-7Q2 added authenticator "SM-A155F" at 16:44 | Whether the subject added it |
| Mailbox misuse | E-AUDIT-01† mailbox audit (from 16:47:30) | Only the subject's own devices | 214 items read, 16:45 send, rule "RSS" hiding replies | Whether anything beyond the 214 items left |
| Outbound | E-TRACE-01† message trace (from 16:45:30); E-SENT employee check | Hui Min got only the genuine 16:29 claims form | The 16:45 "payroll form" to Hui Min + 11 came from S-7Q2 | Which of the 12 recipients clicked |

A and B open identically: same lure, same "the file vanished", same medium-risk sign-in alert. Only the records tell them apart, so a response that skips straight to action loses points in A ("Actions ahead of the evidence", continuity penalties) and misses the attacker's way back in B.

---

## 4. Live events

**Implemented** (`triggers` in `payrollFriday.ts`; `fireDue()` gates them on variant, `minDifficulty`, condition and tutorial). Explicit **acknowledge / defer / delegate** buttons exist only on Daniel's request (`RESPOND_REQUEST`). Every other event is answered by investigating (opening the linked `evidenceRefs`) or by acting through the normal tools.

| Event | Trigger / condition | Difficulty | Seen by (co-op) | What it changes | Options |
|---|---|---|---|---|---|
| Employee says they opened the payroll attachment (`EV-SUBJECT-REPORT`) | 16:42, case opens | All | Both | Starts the case; the subject is Rin if she clicked, otherwise Amina | Investigate (E-REPORT-01, talk to the subject) |
| Risky sign-in alert (`EV-SIGNIN-ALERT`) | 16:43 | All | Both | Same alert in A and B | Investigate E-SIGNIN-01, callback |
| **Backup as benign noise** (`EV-BACKUP`) | 16:44, BKP-FRI-1644 | All | Both | Loud 4.1 GB/min alert, approved CHG-2210 | Investigate E-BACKUP-01 and leave it; pulling FLOOR-3 pauses it (−15) |
| Hui Min phones the helpdesk (`EV-HUIMIN-CALL`) | 16:45:30, rings the phone | All | Trainee | Points to the outbound message | Answer; investigate E-TRACE-01 |
| **Developer requests approval** (`EV-DANIEL-REQ`) | 16:46:30 | All | Both | Competes for attention before the 17:00 freeze | **Acknowledge / defer / delegate**; ignoring it fires `EV-DANIEL-NUDGE` at 16:53 (−5) |
| **Director pressure** (`EV-DIRECTOR-PRESSURE`) | 16:47, Mr Lim: "do not take any Finance PC offline" | 3+ | Both | Pushes the player away from justified isolation in B | Act on evidence at port scope. No dedicated button or score line yet |
| **Benign new-laptop sign-in** (`EV-NEW-LAPTOP`) | 16:49, daniel.wong on DEV-LT-2207, ticket HD-5512 | 3+ | Trainee | A second identity alert that is *not* the incident | Leave it. No button and not scored yet (isolating UA-1174 is still penalised) |
| **Fake-IT call** (`EV-FAKE-IT-CALL`) | 16:51, Variant B, only while the attacker session is active | 4+ | Both | Shows the attacker trying to beat MFA | Revoke sessions and remove the method. A faster response means it never fires |
| Consequences | `EV-SECOND-WAVE` (B, 16:50), `EV-BEACON` (B, 16:52), `EV-ATTACKER-RETURNS`, `EV-SUBJECT/AMINA/DANIEL-OFFLINE`, `EV-BACKUP-PAUSED` | All | Both | Make the cost of slow or over-broad action visible | Correct course (`RECONNECT_PORT`, `RESTORE_SEGMENT`, `ENABLE_ACCOUNT`), which is credited in the debrief |

Difficulty also sets the clock speed (1.5–3×), hint cap (3→0), the attacker's return time after revocation (300→180 s) and the log delay (0 / 90 s) (`DIFFICULTY` in `engine.ts`). `engine.test.ts` covers the gating. Difficulty is wired end to end: `startSolo` and `startPair` forward it to `createGame`, and the online room clamps it to 1–5 (`server/index.ts`). Lessons 2 and 3 use the difficulty chosen on the menu; Lesson 1 is fixed at 2.

**Backlog events (not implemented)**

| Event | Proposed trigger | Difficulty | What it would change |
|---|---|---|---|
| Someone approves an unexpected sign-in request | Variant B; Amina taps "Approve" on a prompt she didn't start | 3+ | Tests MFA-fatigue triage inside the flagship. The Risk Lab simulation already covers it |
| Colleague installs a "utility" | Hui Min installs a PDF tool from a search ad | 3+ | Benign in A, proxyware in B; hooks into *The Download* |
| Build after a dependency update | Daniel's CI pulls a new patch version | 4+ | Unexpected outbound call during `npm install`; hooks into *Chain Reaction* |
| Folder shared with an unfamiliar recipient | "Anyone with the link" on Payroll-Dec | 3+ | Authorised vs unauthorised; hooks into *The Quiet Export* |
| Service advisory | A KEV-style notice for a campus service | 4+ | "Patch, then investigate the past"; hooks into *Map Offline* |

---

## 5. Solo vs co-op

| | Solo, "First Day" (12–15 min) | Co-op, "Two Desks" (15–20 min) |
|---|---|---|
| Seats | One person plays Rin (employee, 16:24–16:42), then takes over as Arif (IT trainee) at 16:42 | Two seats in a server-authoritative online room (spectators allowed), or local hot-seat "pair" mode |
| Evidence | The `solo` actor can read every record, and every event is public | Split by each record's `roles`: **employee only**: E-MEMORY, answering the callback. **Both**: asset tags, the subject's testimony, the Sent folder, Daniel's request, backup alert. **Trainee only**: queue report, mail records, endpoint, sign-ins, methods, audit, trace, correlation, spare, closet. Trainee-only events: Hui Min's call, audit ready, new laptop |
| Must talk | n/a | The employee reads the asset tag aloud and the trainee filters the audit by it. The trainee's callback rings Rin's desk phone, and only the employee can answer. Pins in the shared case file show summaries only |
| Onboarding | 5 Stage-1 steps (welcome, phone, practice report, claims form, lure), then 6 Stage-2 steps (Spot, Understand, Trace, Pin, Respond, Recover). Coaching runs only at difficulty 1–2 | 5 co-op Stage-1 steps (handover note + welcome call, practice report end to end, ordinary work, lure), then 3 Stage-2 steps (meet, link device to account, one pin each). `ROLE_CARDS` list what each seat can and cannot do |
| Swap | "Replay other variant" | Only the host can swap, and only between rounds (`room:swap`). Round 1 is Variant B; later rounds alternate |

---

## 6. What is tracked and scored

Payroll Friday, `buildDebrief()`:
- **Evidence-based decisions.**
  - "Key records found": 50 pts, against `KEY_EVIDENCE` (8 per variant).
  - Endpoint, account and outbound findings that match the truth.
  - Correlation: 10 pts, or 5 if the wrong tag was tried first.
  - "Actions ahead of the evidence": −5 each, max −20. Examples: isolating before reading the endpoint record, or revoking before reading sign-ins.
  - A claims table marks each finding supported, open or unsupported, with its basis.
- **Useful reporting (employee).**
  - Viewed the sender (15), verified via the directory (20), didn't open (20), reported (25).
  - Prompt report after a mistake (15, or 5 if late).
  - Report accuracy: 20 × the share of true facts picked, −5 per false one.
  - Penalties: −10 for "verifying" through the email's own number or reply; −10 for typing a password.
- **Proportionate containment.**
  - Variant B containment: endpoint 25 (full credit by 16:52), sessions 20 (by 16:50), method 20, password 5, inbox rule 10, purge 10, trace 10. −10 if the attacker returns.
  - Continuity starts at 100 and deducts for: payroll missed −35, isolating in A −15, each wrong PC −10 (the note credits a correction), Daniel's build −10, whole floor −15, backup −15, needless revocation or reset in A −5 each.
- **Verified recovery.**
  - `MOVE_TO_SPARE` is refused until `VERIFY_SPARE` has run. `CONFIRM_ACCESS` closes the loop.
  - Recovery is scored indirectly: "subject waited" (up to −20), the payroll cut-off, and a "did well" line. There is no dedicated points line.
- **Interim action credit.**
  - "Account = verifying" earns 5 of 10.
  - In B, isolating before the audit lands (16:47:30) earns "Sound interim decision".
  - Preserving evidence before isolation earns 5.

Risk Walk scores spot accuracy (40%), judgement (30%: category and severity) and response (30%: correct fix), and exports a CSV risk register. Risk Lab `scoreResponse()` scores:
- **Spot:** F1 over true signals vs noise and decoys.
- **Understand:** the entry stage, 100 / 40 / 0.
- **Respond:** coverage of the needed responses, minus penalties for unneeded disruption and −10 for restoring before preserving.

After each exercise the player can download a JSON training record. Completion is not a certification.

---

## 7. Fiction vs reality

**Fictional:**
- Merbau University and every person in it.
- All hosts, asset tags, ports and change numbers: CHG-2210, HD-5512, BKP-FRI-1644.
- Domains (`.example`), IPs (RFC 5737), authenticator SM-A155F and session IDs.
- The planned missions' MAPSRV-2026-11 advisory and the `tiny-cache-kit` package.

No real malware, exploit code or indicators of compromise are reproduced.

**Illustrative, not measured:**
- Every score weight and grade band.
- Clock speeds, and the ~5-minute audit latency. Microsoft Learn says consent audit entries can take 30 min to 24 h.
- 214 items read, 4.1 GB/min, 7 recipients, 12 forwarded recipients.
- Risk Walk likelihood × impact ratings.
- All Risk Lab probabilities, money ranges, record counts and `harmScore` weights, as stated in `riskLab.ts` and `risk-lab-research.md`.

**Real, cited:**
- Microsoft Q3 2026 figures: payroll at 6–7% of impersonation lures; 12.1M QR attacks.
- IC3 2025 BEC losses.
- KEV listings.
- Act 854 timings (immediately, 6 h, 14 d), which apply only to designated NCII entities. **Whether a university is designated is not verified.**
- The PDPA s.12B duty and the 72-hour question on the DBN form. **The 7-day data-subject deadline is not verified.**

Missions are "inspired by" these sources, not recreations of them.

---

## 8. Campaign backlog (ordered)

Estimates are for one developer who already knows the engine.

1. **Fix difficulty plumbing** (store and server forward `difficulty`). 30 min. This unlocks the director, new-laptop and fake-IT events in the UI.
2. **Finish the Risk Lab screen** on the existing core. In progress, about half a day.
3. **Generic event triage.** Acknowledge / investigate / defer / delegate on every live event, with score lines for director pressure (stayed at port scope) and the new laptop (left alone). About half a day.
4. **Payroll Friday backlog events** (the five in §4). About 1 day.
5. **The Download** (fake installer, persistence). Reuses the endpoint, spare and port tools. 2–3 days.
6. **Release Gate** (SQL injection). Needs a playable developer seat and a test runner panel. 2–3 days.
7. **The Quiet Export** (authorised vs unauthorised transfer). 2 days.
8. **Consent Trap** (new; illicit OAuth consent). Needs a spec first, then 2 days, reusing the identity console. The "password reset doesn't help" lesson pairs well with Payroll Friday.
9. **Chain Reaction** (worm, leaked publish token, secret rotation). 4–5 days.
10. **Map Offline** (exploited internet-facing service, tier-5 revision). About 4 days.
11. **Locked Out** (ransomware recovery; carries over the backup state from Payroll Friday). 4–5 days.
12. **Chat/SMS lure channel** (row 1d). Adds a phone-messages surface. 1–2 days.
