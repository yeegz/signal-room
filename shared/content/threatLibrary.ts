// Signal Room — threat library (verified 6 Dec 2026, MYT).
// Plain-language cards for the in-game "Signal Library". Every realWorld entry was fetched and read
// on 6 Dec 2026 unless its `confirms` text says otherwise. See docs/research/threat-research.md.
//
// status labels:
//   confirmed-exploitation  an official body or the victim confirmed real compromise/exploitation/loss
//   campaign-observed       a vendor/CERT observed live activity; scale or victims not fully stated
//   blocked-attempts        detections, probing or blocked delivery; no compromise reported
//   suspected               claims or attributions that are not confirmed
//   guidance                standards, frameworks and official how-to (not an incident)
//
// All Signal Room people, organisations and logs are fictional. Real sources "inspired" the cases;
// the game does not recreate any real incident.

export interface ThreatEntry {
  id: string;
  name: string;
  plainName: string;
  family: 'phishing' | 'malware' | 'propagation' | 'appsec' | 'exposed-service' | 'ransomware' | 'data-exposure' | 'identity' | 'social';
  oneLiner: string;
  spot: string[];
  understand: string[];
  respond: { employee: string[]; it: string[] };
  signalVsNoise: string;
  realWorld: {
    title: string;
    publisher: string;
    date: string;
    url: string;
    confirms: string;
    status: 'confirmed-exploitation' | 'campaign-observed' | 'blocked-attempts' | 'suspected' | 'guidance';
  }[];
  mission: { id: string; name: string; status: 'playable' | 'planned' };
  /** MITRE ATT&CK id(s) */
  attack?: string;
}

type Source = ThreatEntry['realWorld'][number];

type Status = Source['status'];
const src = (title: string, publisher: string, date: string, url: string, confirms: string, status: Status): Source =>
  ({ title, publisher, date, url, confirms, status });

// ---------------------------------------------------------------- missions

const M = {
  payroll: { id: 'payroll-friday', name: 'First Day / Payroll Friday', status: 'playable' },
  release: { id: 'release-gate', name: 'Release Gate', status: 'planned' },
  download: { id: 'the-download', name: 'The Download', status: 'planned' },
  chain: { id: 'chain-reaction', name: 'Chain Reaction', status: 'planned' },
  map: { id: 'map-offline', name: 'Map Offline', status: 'planned' },
  quiet: { id: 'quiet-export', name: 'The Quiet Export', status: 'planned' },
  locked: { id: 'locked-out', name: 'Locked Out', status: 'planned' },
} satisfies Record<string, ThreatEntry['mission']>;

// ---------------------------------------------------------------- sources

const S = {
  msEmailQ3: src('Email threat landscape: Q3 2026 trends and insights', 'Microsoft Threat Intelligence', '2026-11-05',
    'https://www.microsoft.com/en-us/security/blog/2026/11/05/email-threat-landscape-q3-2026-trends-and-insights/',
    'Payroll update requests were the top financial lure (6–7% of impersonation attacks); most payloads aimed at credential theft.', 'blocked-attempts'),
  msEmailQ3Qr: src('Email threat landscape: Q3 2026 trends and insights', 'Microsoft Threat Intelligence', '2026-11-05',
    'https://www.microsoft.com/en-us/security/blog/2026/11/05/email-threat-landscape-q3-2026-trends-and-insights/',
    'About 12.1 million QR code attacks detected in Q3 2026, mostly inside PDFs; one led to device-code phishing.', 'blocked-attempts'),
  msEmailQ3Bec: src('Email threat landscape: Q3 2026 trends and insights', 'Microsoft Threat Intelligence', '2026-11-05',
    'https://www.microsoft.com/en-us/security/blog/2026/11/05/email-threat-landscape-q3-2026-trends-and-insights/',
    'About 6.2 million business-contact-impersonation attacks in Q3; invoice payment requests rose 89% in September.', 'blocked-attempts'),
  msPasskey: src('Passkey-themed social engineering leads to identity and cloud compromise', 'Microsoft Security Blog', '2026-09-09',
    'https://www.microsoft.com/en-us/security/blog/2026/09/09/passkey-themed-social-engineering-leads-identity-cloud-compromise/',
    'Attackers posing as IT used AiTM/device-code phishing, registered their own MFA method, then took mail and files.', 'confirmed-exploitation'),
  msPasskeyExfil: src('Passkey-themed social engineering leads to identity and cloud compromise', 'Microsoft Security Blog', '2026-09-09',
    'https://www.microsoft.com/en-us/security/blog/2026/09/09/passkey-themed-social-engineering-leads-identity-cloud-compromise/',
    'After takeover, files were pulled from SharePoint/OneDrive at under 1,000 items per hour, keeping volume low.', 'confirmed-exploitation'),
  msLearnCompromised: src('Respond to a compromised email account in Microsoft 365', 'Microsoft Learn', '2026-12-05 (updated)',
    'https://learn.microsoft.com/en-us/defender-office-365/responding-to-a-compromised-email-account',
    'Official order: reset or disable, revoke sessions, remove unknown MFA methods, check inbox rules and sent mail.', 'guidance'),
  msLearnRemediate: src('Remediate malicious email that was delivered in Office 365', 'Microsoft Learn', '2026-12-05 (updated)',
    'https://learn.microsoft.com/en-us/defender-office-365/remediate-malicious-email-delivered-office-365',
    'IT can find the same message in every mailbox and remove it, including the sender’s copy.', 'guidance'),
  mycertBoss: src("MyCert warns of 'Boss Impersonation' scam email (advisory MA-1439.052026)", 'The Star (reporting MyCERT)', '2026-05-13',
    'https://www.thestar.com.my/tech/tech-news/2026/05/13/mycert-warns-of-039boss-impersonation039-scam-email',
    'Malaysia: emails posing as C-level staff asked for vouchers framed as staff bonuses. No confirmed victims reported.', 'campaign-observed'),
  mycertNov: src('MyCERT Advisories (MA-1513.112026 and others)', 'MyCERT / CyberSecurity Malaysia', '2026-11-22',
    'https://www.mycert.org.my/portal/advisories?id=431fab9c-d24c-4a27-ba93-e92edafdefa5',
    'Malaysia: a fake Sumbangan Tunai Rahmah portal harvested Telegram login codes and 2FA passwords.', 'campaign-observed'),
  mycertBnmApp: src("MyCert flags fake 'BNM Mobile Security' Android app that relays bank card data via NFC (MA-1495.112026)", 'The Star (reporting MyCERT)', '2026-11-05',
    'https://www.thestar.com.my/tech/tech-news/2026/11/05/mycert-flags-fake-039bnm-mobile-security039-app-that-relays-bank-card-data-via-nfc',
    'Malaysia: callers posing as BNM or police talked victims into installing a fake app that relays card data.', 'campaign-observed'),
  pdrmQr: src("Watch out for 'scan artists', public urged", 'The Star (Bukit Aman CCID)', '2026-09-03',
    'https://www.thestar.com.my/news/nation/2026/09/03/watch-out-for-scan-artists-public-urged',
    'Malaysian police: QR codes hide real links; never enter OTPs after scanning; report to NSRC 997.', 'guidance'),
  ic3Bec: src('2025 IC3 Annual Report (Internet Crime Report)', 'FBI Internet Crime Complaint Center', '2026 (covers 2025)',
    'https://www.ic3.gov/AnnualReport/Reports/2025_IC3Report.pdf',
    'Reported BEC losses in 2025 were $3,046,598,558, second only to investment fraud.', 'campaign-observed'),
  ic3Ransom: src('2025 IC3 Annual Report (Internet Crime Report)', 'FBI Internet Crime Complaint Center', '2026 (covers 2025)',
    'https://www.ic3.gov/AnnualReport/Reports/2025_IC3Report.pdf',
    'More than 3,600 ransomware complaints in 2025, reported losses over $32 million; 63 new variants identified.', 'campaign-observed'),
  scatteredSpider: src('Scattered Spider (AA23-320A)', 'CISA / FBI', '2023-11-16 (updated 2025-07-29)',
    'https://www.cisa.gov/news-events/cybersecurity-advisories/aa23-320a',
    'Actors phoned helpdesks posing as staff, used MFA push bombing and SIM swaps, then registered their own MFA.', 'confirmed-exploitation'),
  cisaNumberMatching: src('CISA Releases Guidance on Phishing-Resistant and Numbers Matching Multifactor Authentication', 'CISA', '2022-10-31',
    'https://www.cisa.gov/news-events/alerts/2022/10/31/cisa-releases-guidance-phishing-resistant-and-numbers-matching',
    'Number matching is an interim fix for MFA fatigue; phishing-resistant MFA is the recommended goal.', 'guidance'),
  arup: src("A deepfake 'CFO' tricked the British design firm behind the Sydney Opera House in $25 million scam", 'Fortune', '2024-05-17',
    'https://fortune.com/europe/2024/05/17/arup-deepfake-fraud-scam-victim-hong-kong-25-million-cfo/',
    'Arup confirmed fake voices and images on a video call led to HK$200 million in transfers.', 'confirmed-exploitation'),
  lumma: src('Disrupting Lumma Stealer: Microsoft leads global action against favored cybercrime tool', 'Microsoft On the Issues', '2025-05-21',
    'https://blogs.microsoft.com/on-the-issues/2025/05/21/microsoft-leads-global-action-against-favored-cybercrime-tool/',
    'Over 394,000 Windows PCs infected (16 Mar–16 May 2025); steals passwords, cards, bank and crypto details.', 'confirmed-exploitation'),
  msFakeDownload: src('Fake-download campaign uses trojanized installers to deliver monetization payloads', 'Microsoft Security Research', '2026-11-03',
    'https://www.microsoft.com/en-us/security/blog/2026/11/03/fake-download-campaign-uses-trojanized-installers-deliver-monetization-payloads/',
    'Cracked-software and game-cheat installers bundled proxyware, compute miners and adware; scale not stated.', 'campaign-observed'),
  chainDrop: src('ChainDrop supply chain compromise: Anatomy of a self-propagating worm', 'Microsoft Security Research', '2026-08-04',
    'https://www.microsoft.com/en-us/security/blog/2026/08/04/chaindrop-supply-chain-compromise-anatomy-self-propagating-worm/',
    '400+ npm packages hit; stolen tokens republished packages with install hooks that stole more secrets.', 'confirmed-exploitation'),
  owaspA05: src('A05:2025 Injection', 'OWASP Top 10:2025', '2025',
    'https://top10.owasp.org/2025/A05_2025-Injection/',
    'Injection ranks #5; every tested application had some form of injection; safe APIs are preferred.', 'guidance'),
  owaspA01: src('A01:2025 Broken Access Control', 'OWASP Top 10:2025', '2025',
    'https://top10.owasp.org/2025/A01_2025-Broken_Access_Control/',
    'Ranked #1; 100% of tested apps had some form; changing an ID parameter is a named example.', 'guidance'),
  cisaKevDec4: src('CISA Adds Three Known Exploited Vulnerabilities to Catalog', 'CISA', '2026-12-04',
    'https://www.cisa.gov/news-events/alerts/2026/12/04/cisa-adds-three-known-exploited-vulnerabilities-catalog',
    'Includes CVE-2026-139934, Azure API Management Incorrect Authorization, listed on evidence of active exploitation.', 'confirmed-exploitation'),
  cisaKevGeo: src('CISA Adds Three Known Exploited Vulnerabilities to Catalog', 'CISA', '2026-11-27',
    'https://www.cisa.gov/news-events/alerts/2026/11/27/cisa-adds-three-known-exploited-vulnerabilities-catalog',
    'GeoServer CVE-2026-120705 and CVE-2026-129243 listed on evidence of active exploitation.', 'confirmed-exploitation'),
  geoVendor: src('GeoServer Security Update - November 2026', 'GeoServer project', '2026-11-23',
    'https://geoserver.org/vulnerability/2026/11/23/cve-update.html',
    'Fixes shipped 19 Oct 2026 in 3.0.2, 2.28.6 and 2.27.7, over a month before the KEV listing.', 'guidance'),
  csaGeo: src('GeoServer Under Active Exploitation: KEV-Listed RCE Chains and the WeaveLotus Campaign', 'Cloud Security Alliance', '2026-11-29',
    'https://labs.cloudsecurityalliance.org/research/csa-research-note-geoserver-kev-rce-chains-20261129-csa-styl/',
    'Honeypots saw probing from 25 Nov; no named victims; missing log matches do not prove no compromise.', 'blocked-attempts'),
  cisaGeoIr: src('CISA Shares Lessons Learned from an Incident Response Engagement (AA25-266A)', 'CISA', '2025-09-23',
    'https://www.cisa.gov/news-events/cybersecurity-advisories/aa25-266a',
    'A US agency was breached via GeoServer before patching; an unreviewed EDR alert delayed detection ~3 weeks.', 'confirmed-exploitation'),
  nacsaJoomla: src('Nacsa says Health Ministry, other govt agency websites hacked; urges immediate patch', 'The Star (reporting NACSA)', '2026-06-27',
    'https://www.thestar.com.my/tech/tech-news/2026/06/27/nacsa-issues-advisory-on-critical-vulnerability-related-to-hack-of-health-ministrys-website',
    'Malaysia: government sites hacked; NACSA linked it to a Joomla editor flaw and told NCII entities to report under Act 854.', 'confirmed-exploitation'),
  stopRansomware: src('#StopRansomware Guide', 'CISA / FBI / NSA / MS-ISAC', '2023-09',
    'https://www.cisa.gov/stopransomware/ransomware-guide',
    'Isolate impacted systems immediately; keep offline, encrypted, tested backups; prioritise systems for restore.', 'guidance'),
  nist80061: src('SP 800-61 Rev. 3, Incident Response Recommendations and Considerations for Cybersecurity Risk Management', 'NIST', '2025-04',
    'https://csrc.nist.gov/pubs/sp/800/61/r3/final',
    'Frames incident response as part of overall risk management (CSF 2.0), including recovery and lessons learned.', 'guidance'),
  act854: src('Cyber Security (Notification of Cyber Security Incident) Regulations 2024, P.U. (A) 220', 'NACSA / Attorney General’s Chambers', '2024-08-26 (in force)',
    'https://nacsa.gov.my/doc/CYBER%20SECURITY%20(NOTIFICATION%20OF%20CYBER%20SECURITY%20INCIDENT).pdf',
    'Act 854: designated NCII entities notify immediately, give particulars within 6 hours, more within 14 days.', 'guidance'),
  pdpa: src('Personal Data Protection (Amendment) Act 2024, Act A1727', 'Personal Data Protection Commissioner', '2024',
    'https://www.pdp.gov.my/ppdpv1/wp-content/uploads/2024/11/Act-A1727.pdf',
    's.12B: notify the Commissioner as soon as practicable; notify people if significant harm is likely.', 'guidance'),
  pdpaDbn: src('PDPC Data Breach Notification form', 'Personal Data Protection Commissioner', '2025-03-07',
    'https://www.pdp.gov.my/ppdpv1/wp-content/uploads/2025/03/PDPC_DBN_Form_BI_07032025.pdf',
    'The form asks if notice is made within 72 hours of becoming aware, else reasons for delay.', 'guidance'),
  mitreUsb: src('Replication Through Removable Media (T1091)', 'MITRE ATT&CK', 'current (read 2026-12-06)',
    'https://attack.mitre.org/techniques/T1091/',
    'Malware spreads by copying itself to USB media; mitigations: disable Autorun, block untrusted USB executables.', 'guidance'),
  nist80063b: src('NIST SP 800-63B-4, Digital Identity Guidelines: Authentication and Authenticator Management', 'NIST', '2025-08',
    'https://pages.nist.gov/800-63-4/sp800-63b.html',
    'New passwords must be checked against a blocklist of compromised ones; no forced periodic changes.', 'guidance'),
} satisfies Record<string, Source>;

// ---------------------------------------------------------------- threats

export const THREATS: ThreatEntry[] = [
  {
    id: 'payroll-phishing',
    name: 'Payroll / HR phishing',
    plainName: 'Fake payroll email',
    family: 'phishing',
    oneLiner: 'An email about salary, bonus or bank details that wants you to open, click or sign in.',
    spot: [
      'Payroll or HR topic plus urgency: "update before the cut-off today".',
      'Sender domain is close but not exact, or Reply-To points elsewhere.',
      'Attachment or link asks you to sign in to "view your payslip".',
    ],
    understand: [
      'Passing SPF/DKIM/DMARC only proves the sender owns that domain, not that it is yours.',
      'Most lures aim to steal your sign-in, not install malware.',
    ],
    respond: {
      employee: [
        'Use the Report button; do not forward it to colleagues.',
        'If you opened or signed in, tell IT now. Early is cheap.',
      ],
      it: [
        'Find every copy across mailboxes and remove it, including the sender’s copy.',
        'Check who clicked or signed in, not just who received it.',
      ],
    },
    signalVsNoise: 'Real payroll changes come through the HR portal you already use, never a fresh login link.',
    realWorld: [S.msEmailQ3, S.mycertBoss, S.msLearnRemediate],
    mission: M.payroll,
    attack: 'T1566.001, T1566.002',
  },
  {
    id: 'bec-invoice-fraud',
    name: 'Business email compromise / invoice fraud',
    plainName: 'Fake boss or supplier asking for money',
    family: 'social',
    oneLiner: 'Someone posing as a manager or supplier asks you to pay, change bank details or buy vouchers.',
    spot: [
      'New bank details on a "routine" invoice, or a request to keep it quiet.',
      'Boss writes from a personal address asking for gift cards or a quick transfer.',
      'The real thread was hijacked: right names, slightly wrong address or tone.',
    ],
    understand: [
      'No malware needed; the goal is a payment you authorise yourself.',
      'A compromised real mailbox makes the email look genuine in every way.',
    ],
    respond: {
      employee: [
        'Verify by calling a number you already have, never one in the email.',
        'If money moved, tell finance and the bank immediately; speed matters for recall.',
      ],
      it: [
        'Check the sender mailbox for sign-in anomalies, forwarding and hidden inbox rules.',
        'Require two-person approval for any change to payee bank details.',
      ],
    },
    signalVsNoise: 'A changed bank account is the signal; an urgent, polite tone alone is just noise.',
    realWorld: [S.ic3Bec, S.msEmailQ3Bec, S.mycertBoss],
    mission: M.payroll,
    attack: 'T1656, T1534',
  },
  {
    id: 'aitm-session-theft',
    name: 'Credential phishing with adversary-in-the-middle (AiTM) session theft',
    plainName: 'Fake sign-in page that steals your logged-in session',
    family: 'identity',
    oneLiner: 'A fake login page passes your password and MFA to the real site and keeps your session.',
    spot: [
      'A sign-in page reached from an email, QR code or chat link.',
      'The address bar is not your company’s real sign-in domain.',
      'You were asked for a code you did not start a sign-in for.',
    ],
    understand: [
      'Normal MFA does not stop this; the attacker copies the session after you pass it.',
      'Changing the password alone does not end a stolen session.',
    ],
    respond: {
      employee: [
        'Tell IT that you entered details, and when. Do not wait to "see what happens".',
        'Never share a login or 2FA code with anyone, including "IT".',
      ],
      it: [
        'Revoke sessions and refresh tokens, then reset the password.',
        'Review sign-ins for new IPs or devices after the click time.',
      ],
    },
    signalVsNoise: 'A sign-in from an unfamiliar place right after the click is signal; one failed login is noise.',
    realWorld: [S.msPasskey, S.mycertNov, S.msLearnCompromised],
    mission: M.payroll,
    attack: 'T1557, T1539',
  },
  {
    id: 'mfa-fatigue-registered-method',
    name: 'MFA fatigue and attacker-registered MFA methods',
    plainName: 'Approve-spam and a stranger’s phone on your account',
    family: 'identity',
    oneLiner: 'Attackers spam MFA prompts until you approve, then add their own authenticator to stay in.',
    spot: [
      'Several MFA prompts you did not trigger, often late or during meetings.',
      'An email saying "new sign-in method added" that you did not add.',
    ],
    understand: [
      'One tired tap gives the attacker a working session.',
      'Their added authenticator survives your password reset unless IT removes it.',
    ],
    respond: {
      employee: [
        'Deny unexpected prompts and report them; never approve to make them stop.',
        'Report any "method added" alert you do not recognise.',
      ],
      it: [
        'Remove unknown MFA methods, revoke sessions, and require secure re-registration.',
        'Turn on number matching now; move to phishing-resistant MFA.',
      ],
    },
    signalVsNoise: 'A new authenticator registered minutes after a risky sign-in is signal; one stray prompt is noise.',
    realWorld: [S.msPasskey, S.scatteredSpider, S.cisaNumberMatching],
    mission: M.payroll,
    attack: 'T1621, T1098.005',
  },
  {
    id: 'vishing-deepfake',
    name: 'Voice phishing, helpdesk impersonation and deepfake calls',
    plainName: 'Phone or video call from fake IT or a fake boss',
    family: 'social',
    oneLiner: 'A caller posing as IT, a bank or an executive talks you into a code, an app or a payment.',
    spot: [
      'Unexpected call from "IT" asking you to approve a prompt or read a code.',
      'Caller pushes you to install an app or move money quickly.',
      'A video call where the "boss" avoids questions only the real one could answer.',
    ],
    understand: [
      'Caller ID, voices and faces can all be faked.',
      'Attackers also call the helpdesk pretending to be you, to reset your MFA.',
    ],
    respond: {
      employee: [
        'Hang up and call back using the directory number.',
        'Never install apps or tap your card because a caller asks.',
      ],
      it: [
        'Helpdesk must verify identity out-of-band before any password or MFA reset.',
        'Log and alert on resets that follow an inbound call.',
      ],
    },
    signalVsNoise: 'A request to bypass the normal process is signal; a call from an unknown number is noise.',
    realWorld: [S.scatteredSpider, S.arup, S.mycertBnmApp],
    mission: M.payroll,
    attack: 'T1566.004, T1656',
  },
  {
    id: 'quishing',
    name: 'Malicious QR codes (quishing)',
    plainName: 'QR code that leads to a fake page',
    family: 'phishing',
    oneLiner: 'A QR code in a PDF, poster or email sends your phone to a phishing page.',
    spot: [
      'A QR code inside an email or PDF asking you to "re-verify" or "view document".',
      'A sticker pasted over an existing QR code in a public place.',
    ],
    understand: [
      'Your phone often sits outside company protections, so the link is not checked.',
      'Some QR lures lead to device-code sign-ins that hand over your account.',
    ],
    respond: {
      employee: [
        'Check the link preview before opening; never enter OTPs after scanning.',
        'Personal money lost in Malaysia? Call NSRC 997 at once.',
      ],
      it: [
        'Treat QR-in-attachment as a link; scan PDFs and Word files for codes.',
        'Restrict device-code sign-in flows where they are not needed.',
      ],
    },
    signalVsNoise: 'A QR code that asks you to sign in is signal; a menu QR on your own office wall is noise.',
    realWorld: [S.msEmailQ3Qr, S.pdrmQr],
    mission: M.payroll,
    attack: 'T1566.001',
  },
  {
    id: 'infostealer',
    name: 'Infostealers',
    plainName: 'Malware that quietly copies your passwords',
    family: 'malware',
    oneLiner: 'Malware grabs saved passwords, browser cookies and wallets, then sells them to other criminals.',
    spot: [
      'You recently ran a "free" tool, crack, or fake CAPTCHA command.',
      'Accounts you never use at work suddenly report new sign-ins.',
    ],
    understand: [
      'Stolen cookies can skip MFA entirely.',
      'Theft finishes in seconds; damage comes later when others buy the logs.',
    ],
    respond: {
      employee: [
        'Tell IT what you ran and when; do not try to clean it yourself.',
        'From a clean device, change passwords saved in that browser.',
      ],
      it: [
        'Isolate the device, then revoke sessions for every account used on it.',
        'Rotate any secrets or tokens stored on that machine.',
      ],
    },
    signalVsNoise: 'Unknown process reading browser data is signal; a slow PC alone is noise.',
    realWorld: [S.lumma],
    mission: M.download,
    attack: 'T1555.003, T1539, T1204.002',
  },
  {
    id: 'fake-download',
    name: 'Fake downloads, trojanized installers and fake updates',
    plainName: 'Installer that brings hidden extras',
    family: 'malware',
    oneLiner: 'A download that looks like real software or an update installs something else alongside it.',
    spot: [
      'Software from a search ad, forum or "free full version" site.',
      'A browser pop-up says your browser or player needs an urgent update.',
      'Installer asks for admin rights for a simple tool.',
    ],
    understand: [
      'The real program may work fine, hiding the bundled payload.',
      'Hidden extras can turn your PC into a paid proxy for strangers.',
    ],
    respond: {
      employee: [
        'Install only from the company portal or the vendor’s official site.',
        'Already ran it? Leave the PC on, unplug the network, call IT.',
      ],
      it: [
        'Check new scheduled tasks, services and outbound connections since install time.',
        'Collect an investigation package before reimaging.',
      ],
    },
    signalVsNoise: 'A new SYSTEM scheduled task after an install is signal; the installer’s own updater is noise.',
    realWorld: [S.msFakeDownload, S.mycertBnmApp],
    mission: M.download,
    attack: 'T1204.002, T1189, T1053.005',
  },
  {
    id: 'supply-chain-worm',
    name: 'Supply-chain and dependency compromise (worms)',
    plainName: 'Poisoned code library that spreads itself',
    family: 'propagation',
    oneLiner: 'A trusted package is republished with malware that steals tokens and uses them to infect more packages.',
    spot: [
      'A dependency got a surprise patch release with a new install script.',
      'Build logs show unexpected network calls during install.',
      'Your repos or packages show publishes nobody on the team made.',
    ],
    understand: [
      'Install hooks run automatically, before anyone opens the code.',
      'Signed provenance shows where it was built, not that it is safe.',
    ],
    respond: {
      employee: [
        'Developers: stop the build and report; do not "just reinstall".',
        'Do not paste tokens into chats while it is investigated.',
      ],
      it: [
        'Pin to a known-good version and rebuild from a clean environment.',
        'Revoke and rotate exposed credentials from a known-clean machine.',
      ],
    },
    signalVsNoise: 'A new preinstall hook in a patch version is signal; a normal version bump is noise.',
    realWorld: [S.chainDrop],
    mission: M.chain,
    attack: 'T1195.002, T1552.001',
  },
  {
    id: 'usb-removable-media',
    name: 'USB and removable media',
    plainName: 'Unknown USB stick',
    family: 'propagation',
    oneLiner: 'A found or shared USB drive carries malware that runs or copies itself to other machines.',
    spot: [
      'A USB drive left in the car park, lobby or posted to you.',
      'Files on the drive are shortcuts or scripts disguised as documents.',
    ],
    understand: [
      'Some malware copies itself to every drive plugged into an infected PC.',
      'USB can reach machines that are not on the internet.',
    ],
    respond: {
      employee: [
        'Do not plug it in "to find the owner"; hand it to IT.',
        'Already plugged in? Unplug, leave the PC on, call IT.',
      ],
      it: [
        'Disable Autorun and block untrusted executables from removable media.',
        'Check other machines that drive touched.',
      ],
    },
    signalVsNoise: 'An unknown drive with executables is signal; your own encrypted company USB is noise.',
    realWorld: [S.mitreUsb],
    mission: M.chain,
    attack: 'T1091',
  },
  {
    id: 'password-reuse',
    name: 'Password reuse and credential stuffing',
    plainName: 'Same password, many accounts',
    family: 'identity',
    oneLiner: 'Passwords leaked from one site are tried automatically on your work accounts.',
    spot: [
      'Many failed sign-ins on your account from different places.',
      'An alert that your password appears in a known breach.',
    ],
    understand: [
      'One leak becomes many break-ins when the password is reused.',
      'Attackers test leaked lists at scale; they do not guess by hand.',
    ],
    respond: {
      employee: [
        'Use a password manager and a unique password for work.',
        'Change any reused password, starting with email and work accounts.',
      ],
      it: [
        'Block known-compromised passwords at set or change time.',
        'Alert on spray patterns: many accounts, few attempts each.',
      ],
    },
    signalVsNoise: 'Failed logins across many accounts from one source is signal; you mistyping twice is noise.',
    realWorld: [S.nist80063b, S.lumma],
    mission: M.payroll,
    attack: 'T1110.004, T1078',
  },
  {
    id: 'sql-injection',
    name: 'SQL injection (OWASP A05:2025 Injection)',
    plainName: 'Search box that runs the attacker’s database commands',
    family: 'appsec',
    oneLiner: 'User input is pasted into a database query, so crafted input changes what the query does.',
    spot: [
      'Code builds SQL by joining strings with user input.',
      'A quote mark in a search causes a database error or odd results.',
    ],
    understand: [
      'One injectable field can expose a whole table, not just one record.',
      'Escaping by hand is fragile; parameterised queries separate code from data.',
    ],
    respond: {
      employee: [
        'Report odd search results or errors to the app owner; do not "test" further.',
      ],
      it: [
        'Developers: use parameterised queries and keep legitimate inputs like O’Brien working.',
        'Add tests for normal and hostile input; review logs for past abuse.',
      ],
    },
    signalVsNoise: 'A database error echoed to users is signal; an empty search result is noise.',
    realWorld: [S.owaspA05],
    mission: M.release,
    attack: 'T1190',
  },
  {
    id: 'broken-access-control',
    name: 'Broken access control (OWASP A01:2025)',
    plainName: 'Seeing data that isn’t yours',
    family: 'appsec',
    oneLiner: 'The app checks you are logged in, but not whether this record or action is yours.',
    spot: [
      'Changing an ID in the URL shows another person’s record.',
      'Staff-only pages or APIs answer without checking your role.',
    ],
    understand: [
      'Hiding a button is not a permission check; the server must decide.',
      'It is the most common web weakness in OWASP’s 2025 data.',
    ],
    respond: {
      employee: [
        'If you can see someone else’s data, stop, screenshot, and report it.',
      ],
      it: [
        'Developers: deny by default and check ownership on every request server-side.',
        'Write tests that try another user’s ID and expect refusal.',
      ],
    },
    signalVsNoise: 'Another person’s record loading for you is signal; a 403 error is the system working.',
    realWorld: [S.owaspA01, S.cisaKevDec4],
    mission: M.release,
    attack: 'T1190',
  },
  {
    id: 'exploited-internet-service',
    name: 'Exploited internet-facing service',
    plainName: 'Public server attacked through a known bug',
    family: 'exposed-service',
    oneLiner: 'Attackers scan the internet for an unpatched server, like a map service, and break in.',
    spot: [
      'A vendor patch or KEV/NACSA alert names software you run publicly.',
      'Odd requests or new admin objects appear in that server’s logs.',
    ],
    understand: [
      'Patching closes the door but does not show whether someone already came in.',
      'Clean logs are not proof; some request bodies are never logged.',
    ],
    respond: {
      employee: [
        'Report a public service acting strangely; you may be first to notice.',
      ],
      it: [
        'Check version and exposure; patch, then hunt for access before the patch.',
        'Preserve logs, isolate the host, rotate credentials it stored.',
        'Malaysia: designated NCII entities must notify NACSA under Act 854.',
      ],
    },
    signalVsNoise: 'Unknown stored queries on the server are signal; internet-wide scanning alone is background noise.',
    realWorld: [S.cisaKevGeo, S.geoVendor, S.csaGeo, S.cisaGeoIr, S.nacsaJoomla, S.act854],
    mission: M.map,
    attack: 'T1190',
  },
  {
    id: 'ransomware',
    name: 'Ransomware and recovery',
    plainName: 'Files locked for a ransom',
    family: 'ransomware',
    oneLiner: 'Attackers encrypt systems, often after copying data, and demand payment to unlock or not leak it.',
    spot: [
      'Files renamed with a new extension and a ransom note on screen.',
      'Shared drives suddenly unreadable for several people at once.',
    ],
    understand: [
      'Attackers usually got in days earlier; encryption is the last step.',
      'Backups that are online can be encrypted too.',
    ],
    respond: {
      employee: [
        'Unplug the network cable, leave the PC on, call IT.',
        'Do not reboot, delete the note, or try to decrypt.',
      ],
      it: [
        'Isolate affected systems immediately; power off only if you cannot disconnect.',
        'Restore from offline backups after finding how they got in.',
        'Assess PDPA breach notice (72h form) and Act 854 duties if NCII.',
      ],
    },
    signalVsNoise: 'Mass file renames in minutes is signal; one corrupt file is noise.',
    realWorld: [S.stopRansomware, S.ic3Ransom, S.nist80061, S.act854, S.pdpaDbn],
    mission: M.locked,
    attack: 'T1486, T1490',
  },
  {
    id: 'data-exposure',
    name: 'Data exposure, oversharing and suspicious large transfers',
    plainName: 'Data leaving where it shouldn’t',
    family: 'data-exposure',
    oneLiner: 'Personal or company data is shared too widely or copied out, by mistake or on purpose.',
    spot: [
      'A file link set to "anyone with the link" containing staff or customer data.',
      'A large upload to a personal cloud or unknown site at an odd time.',
      'Slow, steady downloads from file shares by one account.',
    ],
    understand: [
      'A big transfer may be an approved backup; check the change record first.',
      'Attackers keep volume low to avoid alerts.',
    ],
    respond: {
      employee: [
        'Fix your own over-shared link, then tell IT what was exposed.',
        'Do not delete evidence or message the person you suspect.',
      ],
      it: [
        'Match the transfer to an approved change, owner and destination before acting.',
        'Malaysia PDPA: notify the Commissioner promptly; the form expects 72 hours.',
      ],
    },
    signalVsNoise: 'A transfer with no change record to an unknown destination is signal; the scheduled backup is noise.',
    realWorld: [S.msPasskeyExfil, S.pdpa, S.pdpaDbn],
    mission: M.quiet,
    attack: 'T1567.002, T1213.002',
  },
];

export const THREAT_BY_ID: Record<string, ThreatEntry> = Object.fromEntries(THREATS.map((t) => [t.id, t]));
