# Signal Room: campaign plan

> Signal Room helps new employees practise their first cybersecurity incident before it happens at work.

The campaign has seven missions, one per threat family. Every mission takes place at the fictional Merbau University and uses the same three roles:
- **Employee**: reports and verifies. Has no security background.
- **IT trainee**: investigates, contains and recovers. Every action is logged.
- **Developer**: owns code and builds. Planned role.

Sources were checked on 6 Dec 2026. The full list is in `docs/research/threat-research.md`. Player-facing cards are in `shared/content/threatLibrary.ts`.

**Difficulty tiers**
| Tier | What the player does |
|---|---|
| 1 | Recognise and report |
| 2 | Verify through a trusted channel |
| 3 | Correlate evidence and contain at the right scope |
| 4 | Separate signal from noise, and pick between plausible stories |
| 5 | Act on incomplete information, then revise a decision when new evidence arrives |

---

## 1. First Day / Payroll Friday: phishing and account takeover
**Status: PLAYABLE** (`payroll-friday`, variants A and B). **Tier 1–3.**

- **Objective and roles.**
  - Employee: spot and report a payroll lure, and admit a click without fear.
  - Trainee: tell "delivered" apart from "executed", link the device to the account, and contain at the right scope.
- **Verified references.**
  - Microsoft Threat Intelligence, *Email threat landscape: Q3 2026 trends and insights*, 5 Nov 2026, https://www.microsoft.com/en-us/security/blog/2026/11/05/email-threat-landscape-q3-2026-trends-and-insights/. Payroll requests were the top financial lure, and most payloads aimed at credential theft.
  - Microsoft Security Blog, *Passkey-themed social engineering leads to identity and cloud compromise*, 9 Sep 2026, https://www.microsoft.com/en-us/security/blog/2026/09/09/passkey-themed-social-engineering-leads-identity-cloud-compromise/. Attackers registered their own MFA methods and misused mailboxes.
  - Microsoft Learn, *Respond to a compromised email account*, updated 5 Dec 2026, https://learn.microsoft.com/en-us/defender-office-365/responding-to-a-compromised-email-account
- **Fictional assumptions.**
  - The lookalike domain `merbau-payrol1.example` passes its own SPF/DKIM checks.
  - In Variant B, a script runs, reads saved browser passwords, takes a session, registers authenticator SM-A155F, and sends the lure on to HR (Hui Min) and Daniel.
- **Initial report.** Rin, on her first day, receives "December payroll: confirm details before 17:00". The subject is whoever opened it: Rin or Amina.
- **Evidence by role.**
  - Employee: sender details, own memory, asset tag, conversations with the subject, trusted callback, the subject's Sent folder.
  - Trainee: report queue, delivery record, endpoint agent, sign-ins, sign-in methods, mailbox audit, message trace, device correlation.
- **What the clues establish, and what they leave open.**
  - The delivery record shows who received the mail. It does not show who opened it.
  - The endpoint record shows "blocked" (A) or "ran" (B). It does not prove the account was used.
  - The sign-in methods list shows an unknown authenticator. Its owner stays unknown, and so does whether data was taken.
- **Actions and office consequences.** Isolation happens at a closet port.
  - Isolating the wrong port drops Amina in the middle of payroll, or drops Daniel's build.
  - Isolating the FLOOR-3 uplink takes down the whole floor and pauses backup BKP-FRI-1644.
- **Interim response under uncertainty.** In Variant B, isolate only the subject's port and revoke sessions before the full mailbox audit arrives (16:47). The script ran, so waiting costs more than a short loss of the subject's network.
- **Recoverable mistake.** Revoking sessions but leaving SM-A155F in place. The attacker signs in again with that authenticator, and the player must remove the method too.
- **Recovery checks.**
  - The unknown method is removed and the password is reset.
  - The lure is purged everywhere, including the sender's copy.
  - The outbound message is traced, and Hui Min and Daniel are warned.
  - The subject moves to a spare PC that passed its health check.
- **Debrief.**
  - A login link is the signal; passing email authentication is noise.
  - Speed beats blame.
  - The high-volume backup alert was approved change CHG-2210, so it was noise.
  - In Variant B, assess whether the mailbox held personal data. If it did, PDPA s.12B applies, and the DBN form expects notice within 72 hours.

## 2. The Download: malicious and trojanized installers
**Status: PLANNED** (`the-download`). **Tier 2–3.**

- **Objective and roles.**
  - Employee: get software from the Software Centre and report a bad install quickly.
  - Trainee: find persistence and decide whether credentials are at risk.
- **Verified references.**
  - Microsoft Security Research, *Fake-download campaign uses trojanized installers to deliver monetization payloads*, 3 Nov 2026, https://www.microsoft.com/en-us/security/blog/2026/11/03/fake-download-campaign-uses-trojanized-installers-deliver-monetization-payloads/
  - Microsoft, *Disrupting Lumma Stealer*, 21 May 2025, https://blogs.microsoft.com/on-the-issues/2025/05/21/microsoft-leads-global-action-against-favored-cybercrime-tool/
- **Fictional assumptions.**
  - An intern installs "free" screen-recording software from a search ad, and the tool works.
  - Variant A adds proxyware plus a SYSTEM scheduled task.
  - Variant B also reads the browser password store.
- **Symptom.** Hours later, the PC fan is loud. The proxy flags many outbound connections to residential IPs.
- **Evidence by role.**
  - Employee: browser download history, the installer's admin prompt, the "it works fine" testimony.
  - Trainee: endpoint process tree, new scheduled tasks and services, outbound connections, browser-store access events (B only).
- **What the clues establish, and what they leave open.**
  - The scheduled task proves persistence. It does not show what data left.
  - Outbound traffic shows the PC is being used as a relay. It does not show the PC was targeted.
  - Browser-store access is strong evidence that credentials are exposed. Their use elsewhere is still unknown.
- **Actions and office consequences.** Isolating the laptop stops the intern's work, so a verified spare is needed. Leaving the laptop online keeps strangers' traffic leaving from the campus IP.
- **Interim response.** Isolate first and collect an investigation package. In Variant B, revoke sessions for accounts used in that browser before it is confirmed whether they were misused.
- **Recoverable mistake.** Uninstalling the app from Settings and closing the case. The next check shows the scheduled task still relaying traffic.
- **Recovery checks.**
  - No unknown tasks or services remain, and outbound traffic is back to baseline.
  - Sessions are revoked and passwords changed (B).
  - The device is reimaged, or verified clean, before it is returned.
- **Debrief.** "It works" is not "it's clean". Install only from the Software Centre. Report a bad install early.

## 3. Chain Reaction: worms and propagation
**Status: PLANNED** (`chain-reaction`). **Tier 4.**

- **Objective and roles.**
  - Developer and trainee: work out *how* something is spreading before choosing containment.
  - Employee: report that a "colleague's" package or USB drive is behaving oddly.
- **Verified references.**
  - Microsoft Security Research, *ChainDrop supply chain compromise: Anatomy of a self-propagating worm*, 4 Aug 2026, https://www.microsoft.com/en-us/security/blog/2026/08/04/chaindrop-supply-chain-compromise-anatomy-self-propagating-worm/
  - MITRE ATT&CK T1091, *Replication Through Removable Media*, https://attack.mitre.org/techniques/T1091/
- **Fictional assumptions.**
  - The public package `tiny-cache-kit` (fictional) gets a patch release with a `preinstall` hook.
  - Daniel's dev machine installs it through a caret range.
  - The hook reads his `.npmrc` publish token and republishes Merbau's internal `@merbau/forms` with the same hook.
  - CI and three other developer machines then install `@merbau/forms`.
- **The spread mechanism.** It needs all four of these:
  1. Install scripts are allowed to run.
  2. Version ranges are unpinned, so the new patch is pulled automatically.
  3. A publish-capable token is stored on the machine.
  4. That token can publish packages that others depend on.

  Removing any one of the four breaks the chain.
- **Three patterns the player must tell apart.**
  | Pattern | What happens | Evidence | Right lever |
  |---|---|---|---|
  | **Automatic propagation (worm)** | The payload uses stolen credentials to publish *itself*, with no human in the loop | New versions of *your* packages that nobody on the team published, seconds after an install | Revoke tokens, unpublish or deprecate, freeze publishing |
  | **Stolen-credential lateral movement** | A human attacker uses a stolen SSH or cloud key to log in somewhere else | Interactive sessions, gaps of minutes to hours, commands typed in sequence | Rotate the keys, hunt the target hosts |
  | **Common-source exposure** | Many machines install the same bad version on their own | Identical lockfile diff on every host, no host-to-host traffic | Pin or block the version; **network isolation does nothing** |
- **Symptom.** CI shows an unexpected outbound call during `npm install`. The registry shows `@merbau/forms` 2.4.1 published at 03:12 by Daniel's token, while Daniel was asleep.
- **Evidence by role.**
  - Developer: lockfile diffs, package `scripts`, publish history.
  - Trainee: token audit log, endpoint processes on each install host, CI logs.
  - Employee: "I didn't publish anything", and a USB drive left in the lab (a side clue).
- **What the clues establish, and what they leave open.**
  - The publish log proves the token was misused. It does not show whether a human or the hook used it.
  - Matching lockfiles prove common-source exposure. They do not show what secrets each host held.
- **Actions and office consequences.**
  - Freezing all publishing stops the 17:00 release for every team.
  - Revoking all tokens breaks CI until it is re-issued from a clean machine.
- **Interim response.** Freeze publishing and revoke Daniel's token immediately, before attribution is clear. Then pin `tiny-cache-kit` to the last good version.
- **Recoverable mistake.** Isolating the developers' subnet. It spreads nothing further, but builds keep pulling the bad version from the registry. The player must switch to blocking or pinning the version.
- **Recovery checks.**
  - Internal versions published from a clean environment, and the bad version deprecated.
  - Every secret on affected hosts rotated (npm, GitHub, cloud, SSH).
  - Install scripts disabled in CI.
- **Debrief.**
  - Signed provenance shows where a package was built, not whether it is safe.
  - Diagnose the spread pattern before you contain it.
  - USB side clue: unknown drives go to IT and never into a PC.

## 4. Release Gate: a vulnerable new website feature
**Status: PLANNED** (`release-gate`). **Tier 3.** Developer-led, with the trainee as reviewer.

- **Objective.** Find a SQL injection in the new staff search, then fix it with a parameterised query that keeps every legitimate search working. Prove the fix with controlled tests before the 17:00 freeze.
- **Verified references.**
  - OWASP, *A05:2025 Injection*, https://top10.owasp.org/2025/A05_2025-Injection/
  - OWASP, *A01:2025 Broken Access Control*, https://top10.owasp.org/2025/A01_2025-Broken_Access_Control/
- **Fictional assumptions.**
  - Daniel's endpoint `/staff/search?q=` builds this query:
    `"SELECT name, dept, ext FROM staff WHERE name LIKE '%" + q + "%' ORDER BY " + sort`
  - The feature is live only on staging, plus a one-week internal pilot.
- **Symptom.** A helpdesk ticket says "Search for D'Cruz shows a database error". That legitimate input is how the bug is discovered.
- **Legitimate inputs the fix must preserve.**
  - `D'Cruz` and `O'Neill` (apostrophes)
  - `Nur Aisyah binti Ahmad` (spaces)
  - `Ahmad-Faiz` (hyphen)
  - `陈` and `Muñoz` (Unicode)
  - A single letter
  - An empty query: return nothing, not everyone
  - `sort=name|dept`
- **Evidence by role.**
  - Developer: the source code, the staging error log (it shows the raw SQL error to the user), the pilot access logs.
  - Trainee: the WAF log, which shows `q=' OR '1'='1` from one pilot account on Wednesday.
- **What the clues establish, and what they leave open.**
  - The error on `D'Cruz` proves the input reaches SQL unescaped.
  - The WAF hit proves someone *tried*. Whether rows came back depends on the response size in the logs, so it starts unknown.
  - The `sort` concatenation is a second injection point. Placeholders cannot bind identifiers, so it needs an allow-list.
- **Correct fix.**
  - Use `WHERE name LIKE ? ESCAPE '\'` with the bound value `'%' + escapeLike(q) + '%'`.
  - Map `sort` through an allow-list: `{name, dept}`.
  - Return a generic error message.
  - Keep the result to directory fields only. The query must not return the `home_address` column, which is an A01 check.
- **Controlled tests (staging only, synthetic staff data).**
  - Every legitimate input returns the expected rows.
  - `' OR '1'='1` returns 0 rows and no error.
  - `%` and `_` are treated as literal characters.
  - `sort=ext;DROP` is rejected.
  - A unit test asserts the query string contains no user input.
- **Actions and office consequences.**
  - Blocking the whole release delays two unrelated fixes HR is waiting for.
  - Shipping as-is exposes the staff directory.
- **Interim response.** Ship the release with staff search behind a disabled feature flag. Treat the pilot as possibly abused until the response sizes are reviewed.
- **Recoverable mistake.** "Fixing" it by stripping quotes or blocking the word `OR`. The tests then fail on `D'Cruz` and `Orlando`, and the filter can still be bypassed. The player replaces it with parameters.
- **Recovery checks.**
  - All tests are green, and the flag is turned on.
  - Pilot logs show no response larger than normal. If one does, it becomes a data-exposure case, as in Mission 7.
- **Debrief.** A safe API beats input filtering. The real-user bug was the first signal. Never test exploits on production.

## 5. Map Offline: an exploited internet-facing service
**Status: PLANNED** (`map-offline`). **Tier 5.**

- **Objective and roles.**
  - Trainee: handle a patch advisory as a possible *past* compromise, keep a public service running safely, and revise a decision when new evidence lands.
  - Employee (campus events staff): reports what visitors see.
- **Verified references.**
  - CISA, *CISA Adds Three Known Exploited Vulnerabilities to Catalog*, 27 Nov 2026, https://www.cisa.gov/news-events/alerts/2026/11/27/cisa-adds-three-known-exploited-vulnerabilities-catalog
  - GeoServer project, *GeoServer Security Update - November 2026*, 23 Nov 2026, https://geoserver.org/vulnerability/2026/11/23/cve-update.html
  - Cloud Security Alliance, *GeoServer Under Active Exploitation*, 29 Nov 2026, https://labs.cloudsecurityalliance.org/research/csa-research-note-geoserver-kev-rce-chains-20261129-csa-styl/
  - CISA, AA25-266A, 23 Sep 2025, https://www.cisa.gov/news-events/cybersecurity-advisories/aa25-266a
  - The Star (NACSA), Joomla editor flaw advisory, 27 Jun 2026, https://www.thestar.com.my/tech/tech-news/2026/06/27/nacsa-issues-advisory-on-critical-vulnerability-related-to-hack-of-health-ministrys-website
- **Fictional assumptions.**
  - Merbau's campus map runs on a GeoServer-like map server with fictional advisory MAPSRV-2026-11.
  - The public gateway MAP-GW-01 runs a vulnerable version with anonymous WFS enabled.
  - The internal MAP-INT-02 is patched and not exposed.
  - An open day is running.
- **Initial report.** A vendor and KEV-style advisory arrives saying "fixed five weeks ago, now exploited".
- **Evidence by role.**
  - Trainee: version and exposure inventory, access logs, list of stored queries, egress firewall log, backup catalogue.
  - Employee: visitor complaints that "the map shows odd layers".
- **What the clues establish, and what they leave open.**
  - The version and exposure check proves MAP-GW-01 was vulnerable *and* reachable. It does not prove it was exploited.
  - Logs show GetFeatureById requests with XInclude-style patterns from 25 Nov, and stored query `q_tmp81` created then deleted. This proves probing and target validation, but not code execution.
  - POST bodies were not logged, so "no match" proves nothing.
- **Actions and office consequences.**
  - Taking the map offline leaves open-day visitors lost, and the helpdesk fills up.
  - Isolating the gateway breaks the security team's patrol map as well.
- **Interim response.**
  - Copy logs and snapshot the disk first. This is general practice and is not stated in the sources.
  - Serve the public map from a **read-only static backup**. This is a game design choice.
  - Move MAP-GW-01 behind the VPN and block its egress, then patch it.
  - Rotate the PostGIS credentials held in its data directory.
- **Recoverable mistake (tier 5 revision).**
  - The player restores the newest backup (28 Nov), but that backup postdates the probing.
  - A late egress log then shows MAP-GW-01 reaching an unknown IP at 03:12 on 26 Nov.
  - The player must switch to the 18 Nov backup, whose hash is verified and which predates all probing, and escalate to a full compromise investigation.
- **Recovery checks.**
  - Patched version confirmed.
  - No unknown stored queries or prefixed service names.
  - Egress is denied by default.
  - Credentials rotated and the admin console reachable only through the VPN.
  - The map is served from the verified backup, and an EDR alert-review owner is assigned.
- **Debrief.**
  - A patch closes the door but does not tell you who already came in.
  - The absence of evidence is not clearance.
  - Designated NCII entities have reporting duties under Act 854: immediately, then within 6 hours, then within 14 days. Whether a university is designated is **not verified**.

## 6. Locked Out: ransomware and recovery
**Status: PLANNED** (`locked-out`). **Tier 5.**

- **Objective and roles.**
  - Employee: stop, unplug, and report without destroying evidence.
  - Trainee: contain, find the entry point, and restore from a backup they have proven is clean.
- **Verified references.**
  - CISA et al., *#StopRansomware Guide*, Sep 2023, https://www.cisa.gov/stopransomware/ransomware-guide
  - FBI IC3, *2025 IC3 Annual Report*, 2026, https://www.ic3.gov/AnnualReport/Reports/2025_IC3Report.pdf
  - NIST, *SP 800-61 Rev. 3*, Apr 2025, https://csrc.nist.gov/pubs/sp/800/61/r3/final
- **Fictional assumptions.**
  - On Monday at 08:40, files on FIN-FS-01 have the `.lck` extension and a ransom note.
  - The encryption is coming over SMB from one compromised workstation.
  - An immutable weekly copy exists on VAULT-2. If BKP-FRI-1644 was paused in Payroll Friday, the newest clean point is a week older.
- **Initial report.** Amina: "Every payroll file has a weird extension and there's a note on my screen."
- **Evidence by role.**
  - Employee: the note, which files are affected, and when they last worked normally.
  - Trainee: file-server audit showing the writing host and account, endpoint alerts, backup integrity status, the firewall log of a large outbound transfer on Saturday.
- **What the clues establish, and what they leave open.**
  - The SMB writes identify the *encrypting* host. They do not show the *entry point*.
  - Saturday's transfer suggests data theft before encryption. What was taken is unknown until it is matched to file paths.
- **Actions and office consequences.**
  - Isolating the file server stops payroll for everyone.
  - Powering everything off destroys memory evidence.
- **Interim response.**
  - Isolate the encrypting host and the file server immediately.
  - Keep the machines powered on, and power off only if they cannot be disconnected.
  - Disable the account that did the writing.
  - Leave the payment decision to management and legal, and do not restore yet.
- **Recoverable mistake.** Restoring straight onto the network to an online share. Encryption starts again because the attacker still holds the account. The player must re-isolate, close the entry point, and restore to a segmented target.
- **Recovery checks.**
  - The entry point is found and closed.
  - The restore point is verified as predating the intrusion, and integrity has been tested.
  - Credentials are reset and backups are offline again.
  - A PDPA assessment is done: notify the Commissioner as soon as practicable (DBN form: 72 hours) if personal data left. Act 854 applies if Merbau is NCII.
- **Debrief.**
  - Encryption is the last step of the attack, not the first.
  - Online backups are targets too.
  - Restoring before you understand the intrusion invites a second round.

## 7. The Quiet Export: data exposure and suspicious transfers
**Status: PLANNED** (`quiet-export`). **Tier 4.** It has two variants.

- **Objective and roles.**
  - Trainee: decide whether a large transfer is authorised, using records rather than suspicion.
  - Employee: fix your own over-shared link and report it.
- **Verified references.**
  - Microsoft, *Passkey-themed social engineering…*, 9 Sep 2026, URL above. Attackers exfiltrated at under 1,000 items per hour.
  - PDP Commissioner, *Act A1727*, 2024, https://www.pdp.gov.my/ppdpv1/wp-content/uploads/2024/11/Act-A1727.pdf
  - PDP Commissioner, *DBN form*, 7 Mar 2025, https://www.pdp.gov.my/ppdpv1/wp-content/uploads/2025/03/PDPC_DBN_Form_BI_07032025.pdf
- **Fictional assumptions.**
  - **Authorised variant**: a research officer sends a 40 GB dataset to a partner university under change CHG-2291. The destination is on the approved list, and the transfer runs inside the approved window.
  - **Unauthorised variant**: an HR account syncs the `Staff-Records` folder to a personal cloud at 22:00, at about 900 files per hour, and creates an "anyone with the link" share.
- **Symptom.** A data-loss-prevention alert: "Large transfer to external destination."
- **Evidence by role.**
  - Trainee: proxy and data-loss-prevention logs, the change calendar, the destination allow-list, sign-ins for the account.
  - Employee: the manager's callback ("Yes, I approved CHG-2291"), and their own sharing settings.
- **What the clues establish, and what they leave open.**
  - Volume establishes nothing about intent.
  - The change record and allow-list establish authorisation.
  - In the unauthorised variant, a new-device sign-in is consistent with account compromise but does not prove it. The departing employee's intent is unknown and stays out of scope.
- **Actions and office consequences.**
  - Blocking the approved transfer misses a grant deadline.
  - Disabling the HR account during payroll week hurts staff.
- **Interim response (unauthorised variant).**
  - Revoke the public link and block that destination for the account.
  - Preserve logs and revoke sessions.
  - Bring in HR and legal. Do not confront the person or accuse anyone.
- **Recoverable mistake.** Blocking the authorised transfer on volume alone. The researcher escalates, and the player must check CHG-2291 and restore the transfer.
- **Recovery checks.**
  - The link is revoked and the destination contents are requested for deletion.
  - The sign-in is cleared or the account is secured.
  - A PDPA breach assessment is made, and the Commissioner is notified as soon as practicable (DBN form asks about 72 hours).
- **Debrief.** Verify authorisation before you act on volume. Low-and-slow transfers are the real signal.

---

## Progression

| Order | Mission | Tier | Unlocks |
|---|---|---|---|
| 1 | Payroll Friday | 1–3 | Employee and trainee basics: report, correlate, scope |
| 2 | The Download | 2–3 | Persistence; "works" is not "clean" |
| 3 | Release Gate | 3 | Developer role and safe fixes |
| 4 | The Quiet Export | 4 | Authorised vs unauthorised; noise discipline |
| 5 | Chain Reaction | 4 | Diagnosing a spread pattern |
| 6 | Map Offline | 5 | Investigating after a patch; revising a decision |
| 7 | Locked Out | 5 | Recovery under pressure; carries over the backup state from Payroll Friday |

Notes on progression:
- Each mission adds one new skill and reuses earlier ones.
- Merbau's office persists between missions: Rin, Amina, Daniel, VAULT-2 and CHG records.
- The approved-backup "noise" from Payroll Friday becomes the core question of The Quiet Export.

## Fiction vs reality

- All people, organisations, hosts, domains, packages, change numbers and logs are **fictional**. Hosts and domains use reserved `.example` domains and RFC 5737 address ranges.
- The missions are **inspired by**, not recreations of, the sources listed above.
- The GeoServer facts are framed as "CISA lists as exploited; honeypots saw probing". No named victims had been reported as of 29 Nov 2026.
- These details are game design, not sourced guidance:
  - the Map Offline read-only backup
  - the "copy logs first" step
  - the Release Gate tests
- Legal beats are simplified:
  - Whether a given university is an Act 854 NCII entity is **not verified**.
  - The PDPA DBN 7-day deadline for notifying people, and any 1,000-person threshold, are **not verified** against the guideline text.
