# Risk Lab: evidence behind the controls (checked 6 Dec 2026)

Backs the directions in `shared/sim/riskLab.ts`. Sources were read on 6 Dec 2026 unless marked **not verified**. Risk Lab's probabilities and money figures are **illustrative**: they show which way a control pushes an outcome, not a measured rate.

## 1. MFA: what each type does and does not stop

| Claim in Risk Lab | Source | Notes |
|---|---|---|
| Phishing-resistant MFA (FIDO2/WebAuthn, PKI) stops fake sign-in pages; CISA calls it "the gold standard". | CISA, *Implementing Phishing-Resistant MFA*, Oct 2022, https://www.cisa.gov/sites/default/files/publications/fact-sheet-implementing-phishing-resistant-mfa-508c.pdf | CISA ranks the types: FIDO/PKI first; app OTP, number-matching push and token OTP next (these resist push bombing but can still be phished); plain push below that; SMS/voice last. CISA also says any MFA is better than none. |
| Number matching is an interim fix for push fatigue. | CISA, *Implementing Number Matching in MFA Applications*, Oct 2022, https://www.cisa.gov/sites/default/files/publications/fact-sheet-implement-number-matching-in-mfa-applications-508c.pdf | For use only until phishing-resistant MFA is deployed. A denied push may mean the password is known, so Risk Lab logs denied prompts as a signal. |
| Push and OTP are not phishing-resistant; a bare "Approve" tap is no longer acceptable. | NIST SP 800-63B-4, final 31 Jul 2025, https://pages.nist.gov/800-63-4/sp800-63b.html | Phishing resistance needs channel binding or verifier-name binding, as in WebAuthn. Out-of-band and OTP are not phishing-resistant; SMS/voice are *restricted*. |
| MFA blocks most account takeover. | Microsoft, *One simple action you can take to prevent 99.9 percent of attacks on your accounts*, 20 Aug 2019, https://www.microsoft.com/en-us/security/blog/2019/08/20/one-simple-action-you-can-take-to-prevent-99-9-percent-of-account-attacks/ | The figure is "over 99.9 percent of account compromise attacks", not all attacks. No method is published. |
| Same, with a method. | Meyer et al. (Microsoft), *How effective is multifactor authentication at deterring cyberattacks?*, arXiv:2305.00945, 1 May 2023, https://arxiv.org/abs/2305.00945 | MFA cut the risk of compromise by 99.22% overall and 98.56% for accounts with leaked credentials. This is a preprint; I didn't check whether it was later peer-reviewed. |
| Device prompts and security keys beat SMS against targeted attacks. | Google Online Security Blog, *New research: How effective is basic account hygiene at preventing hijacking*, 17 May 2019, https://security.googleblog.com/2019/05/new-research-how-effective-is-basic.html | Targeted attacks: SMS blocked 76%, device prompts 90%; no security-key-only user fell. Google-account data only. |
| Number matching is the default in Microsoft Authenticator. | Microsoft Learn, *number matching*, updated 21 Oct 2026, https://learn.microsoft.com/en-us/entra/identity/authentication/how-to-mfa-number-match | Applies to all Authenticator pushes. The **May 2023 enforcement date is not verified** (secondary coverage only). |

**In Risk Lab:** FIDO2 prevents the AiTM session step ~97% of the time (the gap stands for fallback methods left on). Number matching does nothing against AiTM (the page relays the number) but stops push spam ~92%. Plain push depends on the person.

**Limits Risk Lab teaches:**
- FIDO2 does not stop a helpdesk that resets MFA for a caller.
- FIDO2 does not stop malware stealing a session after a real sign-in.

## 2. Helpdesk impersonation

- **CISA/FBI et al., *Scattered Spider* (AA23-320A).** Published 16 Nov 2023, revised 29 Jul 2025. https://www.cisa.gov/news-events/cybersecurity-advisories/aa23-320a
  - Callers persuade help desks to reset passwords or move MFA to an attacker's device; also push bombing.
  - **Caveat:** the advisory's listed mitigations are allow-listing, FIDO/PKI MFA, RDP limits and offline backups. It does **not** explicitly say "verify help-desk callers".
- **NCSC UK, *Incidents impacting retailers – recommendations from the NCSC*.** 4 May 2025. https://www.ncsc.gov.uk/blog-post/incidents-impacting-retailers
  - The explicit source for the *helpdesk callback* control: review how the helpdesk authenticates staff before resets.

## 3. Endpoint, software and patching

- **EDR block mode vs passive/audit.** Microsoft Learn, *Endpoint detection and response in block mode*, updated 17 Nov 2026. https://learn.microsoft.com/en-us/defender-endpoint/edr-in-block-mode
  - Block mode remediates behavioural detections, which then show as Blocked/Prevented. Passive mode on its own gives no real-time protection.
  - **No efficacy figures** given; Risk Lab's values are illustrative.
  - Audit-only alerts can sit unread: CISA AA25-266A (23 Sep 2025, https://www.cisa.gov/news-events/cybersecurity-advisories/aa25-266a) an unreviewed EDR alert delayed detection ~3 weeks.
- **Patch SLA for internet-facing systems.** CISA BOD 26-04, *Prioritizing Security Updates Based on Risk*, 10 Jun 2026. https://www.cisa.gov/news-events/directives/bod-26-04-prioritizing-security-updates-based-risk
  - Replaces the revoked BOD 22-01 and 19-02. For publicly exposed systems: 3 days for automatable KEV flaws, 14 days for several other high-risk cases (US federal rule; borrowed as good practice).
- **Offline backups.** CISA et al., *#StopRansomware Guide*, Sep 2023. https://www.cisa.gov/stopransomware/ransomware-guide
  - Recommends "offline, encrypted backups", regularly tested.
  - **Caveat:** it says to use cloud *immutable* storage with care, so Risk Lab's control lists setup risk as a limit.

## 4. People factors

| Direction in Risk Lab | Evidence | Strength |
|---|---|---|
| Training lowers clicking only a little. | Ho et al., *Understanding the Efficacy of Phishing Training in Practice*, IEEE S&P 2025, https://sysnet.ucsd.edu/~voelker/pubs/phishtrain-oakland25.pdf. An 8-month randomized trial with about 19,500 staff found no significant link between recent annual training and clicking. Embedded training cut clicking by only about 2 percentage points, and most people closed it within seconds. | Strong (randomized trial), one organisation |
| Embedded "you got phished" training can backfire; reporting by staff works. | Lain, Kostiainen, Čapkun, *Phishing in Organizations*, IEEE S&P 2022, arXiv:2112.07498 (14 Dec 2021), https://arxiv.org/abs/2112.07498. A 15-month study of more than 14,000 staff: embedded training didn't help and may raise susceptibility. Reports from staff arrived quickly (about 10% within 5 minutes) and stayed steady over time. | Strong, one organisation |
| Blame suppresses reporting; a just culture raises it. | NCSC UK, *Phishing attacks: defending your organisation*, reviewed 13 Feb 2024, https://www.ncsc.gov.uk/guidance/phishing. It advises against punishing people who click and recommends a simple, quick way to report. | Guidance, **no measured effect size** |
| Deadline pressure raises clicking. | Jalali et al., JMIR 22(1):e16775, 23 Jan 2020, https://pmc.ncbi.nlm.nih.gov/articles/PMC7005690/. Among 397 hospital staff, feeling rushed was the only significant predictor of real clicks. A small lab study (Zhuo et al., USEC 2024) found no main effect on clicks, though people read emails faster under load. | Moderate / mixed |
| New starters click more. | Keepnet (vendor), 2025: 71% of new hires clicked versus 49% of tenured staff. **Not verified** (seen only in press coverage). | Weak |

**In Risk Lab:** awareness moves click chance ±10–20% but report chance much more; culture sets report chance and delay; deadline ×1.3 clicks; new starters ×1.25 (flagged weak).

## 5. ATT&CK mappings

Checked against Enterprise ATT&CK v20.1 (5 Nov 2026).

**Used with confidence:**
- T1566.001, T1566.002, T1566.004
- T1204.002, T1557, T1539, T1550.004, T1621, T1098.005
- T1078, T1133, T1190, T1021.001, T1105, T1490, T1486
- T1564.008, T1114.002, T1534, T1555.003, T1567.002

**Notes on specific IDs:**
- **T1656 Impersonation was revoked in 2026** and replaced by T1684.001. Risk Lab avoids it and uses T1566.004 for voice phishing.
- **Marked `attackUnsure` in code (best fit, not verified):**
  - T1059.007 (script runs)
  - T1189 (fake download)
  - T1213 (payroll export)
  - T1565.001 (salary account change)
  - T1552.001 (secrets in code)
  - T1021.004 (SSH to build server)
  - T1595.002 (scanning)
  - T1505.003 (appliance backdoor)

## 6. Not verified, in one place

- The Microsoft Authenticator number-matching enforcement date (May 2023).
- Whether Meyer et al. (2023) was peer-reviewed.
- The Keepnet new-hire figures.
- The IEEE page numbers for Ho et al.
- Every probability, response delay and RM figure in Risk Lab. These are illustrative by design.
