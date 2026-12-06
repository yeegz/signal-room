# Risk Walk research

Content: `shared/scenario/riskWalk.ts`. The office, people and notes are fictional. Real sources back the guidance only.

## Risk Walk sources

I read each source on 6 Dec 2026 (MYT). Rating = likelihood × impact: 15+ High (due Today), 8–14 Medium (This week), under 8 Low (This month).

| Hotspot | Rating | Guidance it maps to |
|---|---|---|
| `sticky-password` | 4×5 = 20 | [NIST SP 800-63B-4](https://pages.nist.gov/800-63-4/sp800-63b.html), s.3.1.1.2: there are no forced periodic changes, but a password **must** be changed when there is evidence of compromise. |
| `shared-admin` | 4×5 = 20 | [CIS Control 5, Account Management (v8.1)](https://www.cisecurity.org/controls/account-management) covers credentials for user, admin and service accounts. I read only the overview. The wording of Safeguard 5.4 (dedicated admin accounts) is in the PDF and **not verified**. |
| `unlocked-screen` | 4×4 = 16 | [NCSC, Protecting your devices](https://www.ncsc.gov.uk/collection/small-organisations-guide-to-cyber-security/protecting-your-devices) (reviewed 21 Jul 2026) says to use a PIN or password to stop unauthorised people accessing a device. |
| `usb-drop` | 3×5 = 15 | [MITRE ATT&CK T1091](https://attack.mitre.org/techniques/T1091/) describes malware that spreads through removable media. Mitigations: disable Autorun and block untrusted executables. Threat card: `usb-removable-media`. |
| `switch-default` | 3×5 = 15 | [CISA Secure by Design alert, 15 Dec 2023](https://www.cisa.gov/news-events/alerts/2023/12/15/cisa-secure-design-alert-urges-manufacturers-eliminate-default-passwords) says widely known default passwords are unacceptable. |
| `door-propped` | 3×4 = 12 | [NIST SP 800-53 Rev. 5, PE-3](https://csrc.nist.gov/pubs/sp/800/53/r5/upd1/final): verify authorisation, control entry and exit, keep access logs and secure keys. I read the control text through the csf.tools mirror. |
| `printer-payslips` | 4×3 = 12 | [PDPA 2010 s.9, Security Principle](https://lawplayer.com/my/article/act-709/s-9) requires practical steps against unauthorised access or disclosure, with regard to where the data is stored. This text comes from a secondary site; the Malay text is authoritative. Threat card: `data-exposure`. |
| `qr-sticker` | 3×3 = 9 | [PDRM via The Star, 3 Sep 2026](https://www.thestar.com.my/news/nation/2026/09/03/watch-out-for-scan-artists-public-urged): QR codes hide the real link, so never enter OTPs after scanning. Threat card: `quishing`. |
| `spare-updates` | 3×3 = 9 | The NCSC page above says to keep all devices up to date, automatically where possible. |

**Decoys** have no specific source; reasoning is in each `explanation`.

- `guest-wifi`: the guest network is isolated from staff systems.
- `backup-notice`: the transfer has a schedule, a job id and an approved change.
- `locked-cabinet`, `report-poster` and `visitor-log`: good practice.

**Gaps:** no CISA or NCSC page covers propped doors, so I used PE-3.
