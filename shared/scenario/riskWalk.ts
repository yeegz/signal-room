// Signal Room — "Risk Walk" detective mode: content + scoring core.
//
// Before the Friday shift (15:55) the player walks the Merbau University Finance office (Level 3)
// in first person, examines hotspots, and fills a closed-vocabulary notebook for each one.
// Scoring explains every call and builds a risk register the learner can export as CSV.
//
// All people, organisations and notes are fictional. Real sources only back the guidance; see
// docs/research/risk-walk-research.md. `verified: true` means the page was fetched and read on
// 6 Dec 2026 (MYT) and the `note` states what it confirmed.

// ───────────────────────────────── types

export type RiskCategory = 'credentials' | 'physical' | 'data' | 'device' | 'social' | 'patching' | 'network';
export type Severity = 'low' | 'medium' | 'high';
export type Owner = 'me' | 'manager' | 'it' | 'facilities';
export type Verdict = 'risk' | 'fine';
export type Difficulty = 1 | 2 | 3 | 4 | 5;
/** 1 (rare / minor) to 5 (almost certain / severe) */
export type Scale = 1 | 2 | 3 | 4 | 5;

export const RISK_WALK_IDS = [
  'sticky-password',
  'unlocked-screen',
  'usb-drop',
  'door-propped',
  'printer-payslips',
  'qr-sticker',
  'switch-default',
  'spare-updates',
  'shared-admin',
  'guest-wifi',
  'backup-notice',
  'locked-cabinet',
  'report-poster',
  'visitor-log',
] as const;
export type HotspotId = (typeof RISK_WALK_IDS)[number];

export interface FixOption {
  id: string;
  text: string;
  correct: boolean;
  /** Shown after scoring: why this option is right, or why it falls short. */
  why: string;
}

export interface SourceRef {
  title: string;
  publisher: string;
  date: string;
  url: string;
  /** true = fetched and read on 6 Dec 2026; `note` says what it confirmed. */
  verified: boolean;
  note: string;
}

export interface Hotspot {
  id: HotspotId;
  title: string;
  where: string;
  /** What you see, 1–3 lines. */
  look: string[];
  isRisk: boolean;
  category: RiskCategory;
  severity: Severity;
  likelihood: Scale;
  impact: Scale;
  fixes: [FixOption, FixOption, FixOption];
  owner: Owner;
  /** Plain language, 2–3 sentences: why it is or isn't a risk, and how an attacker would use it. */
  explanation: string;
  /** "Look closer" nudge for difficulty 1–3. Removed by hotspotsFor(4|5). */
  hint?: string;
  realWorld?: SourceRef;
  /** Id in shared/content/threatLibrary.ts */
  threatId?: string;
}

export interface NotebookEntry {
  hotspotId: string;
  verdict: Verdict;
  category?: RiskCategory;
  severity?: Severity;
  fixId?: string;
  owner?: Owner;
}

export type MarkOutcome = 'found' | 'cleared' | 'false-alarm' | 'missed-marked-fine' | 'missed-not-examined' | 'decoy-skipped';

export interface EntryMark {
  hotspotId: HotspotId;
  title: string;
  isRisk: boolean;
  examined: boolean;
  verdict?: Verdict;
  outcome: MarkOutcome;
  verdictCorrect: boolean;
  /** Only for found risks. */
  categoryCorrect?: boolean;
  severityMark?: 'exact' | 'close' | 'off' | 'blank';
  fixCorrect?: boolean;
  /** undefined when the player left "who should act" blank. */
  ownerCorrect?: boolean;
  /** 0–1 contribution to this hotspot (spot 0.4, judgement 0.3, response 0.3). */
  points: number;
  /** One or two lines on this call. */
  feedback: string;
  explanation: string;
  correctFix: string;
  /** Why the player's chosen fix was right or wrong, if they chose one. */
  chosenFixWhy?: string;
}

export type RatingLabel = 'Low' | 'Medium' | 'High';
export type Due = 'Today' | 'This week' | 'This month';

export interface RiskRegisterRow {
  id: string;
  hotspotId: HotspotId;
  finding: string;
  location: string;
  category: RiskCategory;
  likelihood: Scale;
  impact: Scale;
  rating: number;
  ratingLabel: RatingLabel;
  owner: string;
  action: string;
  due: Due;
  /** How it reached the register. */
  source: 'Walkthrough' | 'Found in review';
  status: 'Open';
}

export type Grade = 'Strong' | 'Sound' | 'Partial' | 'Needs work';

export interface RiskWalkResult {
  marks: EntryMark[];
  totals: {
    /** % of risks found plus examined decoys called correctly. */
    spotAccuracy: number;
    /** % category and severity right, over all risks in the walk. */
    judgement: number;
    /** % best fix chosen, over all risks in the walk. */
    response: number;
    overall: number;
  };
  counts: { risks: number; found: number; decoys: number; decoysExamined: number; decoysCleared: number; falseAlarms: number; missed: number };
  decoysCleared: HotspotId[];
  missed: HotspotId[];
  falseAlarms: HotspotId[];
  grade: Grade;
  didWell: string[];
  improvement: string;
  register: RiskRegisterRow[];
}

// ───────────────────────────────── sources (verified 6 Dec 2026 unless marked)

const SRC = {
  nist63b: {
    title: 'NIST SP 800-63B-4, Digital Identity Guidelines: Authentication and Authenticator Management',
    publisher: 'NIST', date: '2025-08', url: 'https://pages.nist.gov/800-63-4/sp800-63b.html', verified: true,
    note: 's.3.1.1.2: no forced periodic password changes, but verifiers "SHALL force a change" when there is evidence of compromise.',
  },
  ncscDevices: {
    title: 'Small organisations guide to cyber security: Protecting your devices',
    publisher: 'NCSC (UK)', date: '2026-04-09 (reviewed 2026-07-21)',
    url: 'https://www.ncsc.gov.uk/collection/small-organisations-guide-to-cyber-security/protecting-your-devices', verified: true,
    note: 'Use a PIN or strong password to stop unauthorised people accessing a device; keep all devices and apps up to date, automatically where possible.',
  },
  mitreUsb: {
    title: 'Replication Through Removable Media (T1091)', publisher: 'MITRE ATT&CK', date: 'current (read 2026-12-06)',
    url: 'https://attack.mitre.org/techniques/T1091/', verified: true,
    note: 'Malware spreads by copying itself to USB media; mitigations include disabling Autorun and blocking untrusted executables.',
  },
  nistPe3: {
    title: 'NIST SP 800-53 Rev. 5, PE-3 Physical Access Control', publisher: 'NIST', date: '2020-09 (updated 2020-12)',
    url: 'https://csrc.nist.gov/pubs/sp/800/53/r5/upd1/final', verified: true,
    note: 'Control text read via the csf.tools mirror: verify authorisation before entry, control ingress/egress, keep physical access logs, secure keys.',
  },
  pdpaS9: {
    title: 'Personal Data Protection Act 2010 (Act 709), s.9 Security Principle', publisher: 'Laws of Malaysia (text via LawPlayer)',
    date: '2010 (as amended)', url: 'https://lawplayer.com/my/article/act-709/s-9', verified: true,
    note: 'A data user must take practical steps to protect personal data from loss, misuse, unauthorised or accidental access or disclosure, having regard to where it is stored.',
  },
  pdrmQr: {
    title: "Watch out for 'scan artists', public urged", publisher: 'The Star (Bukit Aman CCID)', date: '2026-09-03',
    url: 'https://www.thestar.com.my/news/nation/2026/09/03/watch-out-for-scan-artists-public-urged', verified: true,
    note: 'Malaysian police: QR codes hide the real link; never enter OTPs after scanning; report to NSRC 997.',
  },
  cisaDefaults: {
    title: 'CISA Secure by Design Alert Urges Manufacturers to Eliminate Default Passwords', publisher: 'CISA', date: '2023-12-15',
    url: 'https://www.cisa.gov/news-events/alerts/2023/12/15/cisa-secure-design-alert-urges-manufacturers-eliminate-default-passwords', verified: true,
    note: 'States that widely known default passwords are unacceptable in the current threat environment.',
  },
  cis5: {
    title: 'CIS Critical Security Control 5: Account Management (Controls v8.1)', publisher: 'Center for Internet Security',
    date: 'v8.1 (read 2026-12-06)', url: 'https://www.cisecurity.org/controls/account-management', verified: true,
    note: 'Overview read: covers managing credentials for user, administrator and service accounts. Safeguard 5.4 (dedicated admin accounts) is in the full PDF, not read.',
  },
} satisfies Record<string, SourceRef>;

// ───────────────────────────────── story framing (fictional)

export const RISK_WALK_INTRO = {
  title: 'Risk Walk: Finance, Level 3',
  time: '15:55',
  place: 'Merbau University, Finance office (Level 3)',
  from: 'Marcus Tan, IT lead',
  lines: [
    'Payroll runs tonight. Before the Friday shift starts, I do a ten-minute walk of Finance. Today you are doing it.',
    'Look at what people leave out: desks, screens, the printer, the network closet. Some things will be risks. Some will look odd and be perfectly fine.',
    'For each thing you examine, write it up in the notebook: risk or fine, what kind, how serious, and the best fix.',
    'Do not touch anything that could be evidence, and do not plug anything in. At the end we turn your notes into the risk register for Monday.',
  ],
  signoff: 'Thanks, Rin. Take your time; ten careful minutes beats thirty rushed ones.',
} as const;

// ───────────────────────────────── hotspots

const fx = (hotspot: HotspotId, key: string, text: string, correct: boolean, why: string): FixOption =>
  ({ id: `${hotspot}:${key}`, text, correct, why });

export const HOTSPOTS: Hotspot[] = [
  {
    id: 'sticky-password',
    title: 'Password on a sticky note',
    where: "Amina's desk, monitor bezel",
    look: ['A yellow sticky note on the edge of the monitor.', 'It reads "payroll: Merbau#Dec2026".'],
    isRisk: true, category: 'credentials', severity: 'high', likelihood: 4, impact: 5, owner: 'it',
    fixes: [
      fx('sticky-password', 'reset', 'Report it to IT so the payroll password is changed today, then remove the note and help Amina set up the password manager.', true,
        'Anyone who walked past has seen it, so the password must be treated as known. Changing it closes that; the password manager stops the next note.'),
      fx('sticky-password', 'hide', 'Move the note into the desk drawer so it is out of sight.', false,
        'This hides the note but not the fact that the password was on show. Cleaners, visitors and colleagues may already have it.'),
      fx('sticky-password', 'rotate-all', 'Ask IT to force every Finance user to change their password every 30 days.', false,
        'Forced regular changes push people towards notes like this one. Current NIST guidance says change on evidence of compromise, not on a timer.'),
    ],
    explanation:
      'This is the live payroll password, readable by anyone who walks past, including visitors and contractors. Someone who copies it can log in as Amina and change bank details before tonight’s run. The password is now exposed, so hiding the note is not enough; it has to be changed.',
    hint: 'Look closer at the edge of Amina’s monitor. What would a visitor be able to read?',
    realWorld: SRC.nist63b,
    threatId: 'password-reuse',
  },
  {
    id: 'unlocked-screen',
    title: 'Unlocked, unattended PC',
    where: "Daniel's desk, near the window",
    look: ['The chair is empty and the screen is awake.', 'Daniel’s code editor and his inbox are both open.'],
    isRisk: true, category: 'device', severity: 'high', likelihood: 4, impact: 4, owner: 'me',
    fixes: [
      fx('unlocked-screen', 'lock', 'Lock it now (Windows key + L), leave Daniel a short note, and ask IT to check the auto-lock policy.', true,
        'Locking takes two seconds and touches nothing else. The auto-lock check stops it relying on people remembering.'),
      fx('unlocked-screen', 'logoff', 'Sign Daniel out and shut the PC down so nobody can use it.', false,
        'Shutting down can lose his unsaved work and is more than you need to do. Locking gives the same protection.'),
      fx('unlocked-screen', 'leave', 'Leave it; he will be back in a minute and the office is staff-only.', false,
        'A minute is enough to send an email as Daniel or copy files. "Staff-only" still includes cleaners, visitors and contractors.'),
    ],
    explanation:
      'An open session means anyone at the desk is Daniel as far as every system is concerned. A passer-by could send an email in his name, forward his mail, or copy code in under a minute, and the logs would point at him. Locking the screen is the whole fix for today.',
    hint: 'The desk is empty, but is the computer?',
    realWorld: SRC.ncscDevices,
  },
  {
    id: 'usb-drop',
    title: 'USB stick by the entrance',
    where: 'Floor by the office entrance',
    look: ['A USB stick on the carpet just inside the door.', 'Its label says "Salary review 2027 – CONFIDENTIAL".'],
    isRisk: true, category: 'social', severity: 'high', likelihood: 3, impact: 5, owner: 'it',
    fixes: [
      fx('usb-drop', 'hand-in', 'Do not plug it in. Pick it up, hand it to IT with where and when you found it, and let them check it on an isolated machine.', true,
        'IT can examine it safely and find the owner if it is real. You keep your own PC out of it.'),
      fx('usb-drop', 'peek', 'Plug it into the spare PC, which is not used for anything important, to see who owns it.', false,
        'The spare PC is still on the staff network and is 47 days behind on updates. That is exactly where a planted stick wants to run.'),
      fx('usb-drop', 'bin', 'Put it in the confidential waste bin so nobody else picks it up.', false,
        'You lose the chance to learn whether it was planted, and IT cannot warn others if more sticks turn up.'),
    ],
    explanation:
      'A tempting label on a lost stick is a classic lure: curiosity gets it plugged in. A malicious stick can run code or act as a keyboard the moment it is connected, then spread to other drives. If it is genuine, it holds salary data that should not be lying on the floor either way.',
    hint: 'Who drops a confidential salary file at the door, and what does the label want you to do?',
    realWorld: SRC.mitreUsb,
    threatId: 'usb-removable-media',
  },
  {
    id: 'door-propped',
    title: 'Network closet door propped open',
    where: 'Network closet, corridor side',
    look: ['The closet door is held open with a cardboard box.', 'Inside: the network switch and a rack of cables.'],
    isRisk: true, category: 'physical', severity: 'medium', likelihood: 3, impact: 4, owner: 'facilities',
    fixes: [
      fx('door-propped', 'close-report', 'Move the box, close and check the door locks, then report it to Facilities and IT so they find out why it was propped.', true,
        'Closing it fixes today. Finding out why (heat, deliveries, a broken closer) stops it being propped again next week.'),
      fx('door-propped', 'sign', 'Put a "Keep closed" sign on the door.', false,
        'A sign does not lock anything. If people prop it for a reason, such as heat, the sign will be ignored.'),
      fx('door-propped', 'leave', 'Leave it; someone from IT is probably working in there.', false,
        'Nobody is inside. A propped door with no one around is unauthorised access waiting to happen.'),
    ],
    explanation:
      'The closet holds the switch that connects every PC on the floor. With the door open, anyone can plug in their own device, reset equipment, or read the admin label inside. Doors get propped for ordinary reasons, so the fix is closing it and asking why.',
    hint: 'Doors to equipment rooms are meant to close by themselves. What is stopping this one?',
    realWorld: SRC.nistPe3,
  },
  {
    id: 'printer-payslips',
    title: 'Payslips left in the shared printer',
    where: 'Shared printer, next to the coffee corner',
    look: ['A stack of printed payslips in the output tray.', 'Names, salaries and bank details are visible on the top sheet.'],
    isRisk: true, category: 'data', severity: 'medium', likelihood: 4, impact: 3, owner: 'manager',
    fixes: [
      fx('printer-payslips', 'secure-print', 'Take them to the Finance manager now, and ask for payslips to use secure (PIN-release) printing from today.', true,
        'Handing them over fixes the exposure; release-at-printer means nothing prints until the owner is standing there.'),
      fx('printer-payslips', 'shred', 'Shred them straight away so nobody reads them.', false,
        'Someone printed these for a reason and may print them again. The manager needs to know the exposure happened.'),
      fx('printer-payslips', 'flip', 'Turn the stack face down so the details are hidden.', false,
        'Face down still sits in the busiest spot on the floor. Anyone waiting for coffee can pick it up.'),
    ],
    explanation:
      'Payslips are personal data: names, pay and bank details for real colleagues. Left beside the coffee corner they can be read or taken by anyone passing, and under Malaysia’s PDPA the university must take practical steps to prevent that. It is also useful material for a convincing payroll scam.',
    hint: 'What is sitting in the printer tray, and who walks past it every hour?',
    realWorld: SRC.pdpaS9,
    threatId: 'data-exposure',
  },
  {
    id: 'qr-sticker',
    title: 'QR sticker over the IT poster',
    where: 'Notice board by the lifts',
    look: ['A "Scan for free parking" QR sticker.', 'It is stuck on top of the official IT reporting poster.'],
    isRisk: true, category: 'social', severity: 'medium', likelihood: 3, impact: 3, owner: 'it',
    fixes: [
      fx('qr-sticker', 'report', 'Do not scan it. Photograph it, report it to IT, then remove it so others are not caught.', true,
        'The photo lets IT warn others and check for more stickers. Removing it stops new scans.'),
      fx('qr-sticker', 'scan-check', 'Scan it and check whether the website looks genuine before deciding.', false,
        'A convincing login page is the whole point. Scanning puts you one tap away from entering your password.'),
      fx('qr-sticker', 'ignore', 'Ignore it; parking offers are not an IT matter.', false,
        'Someone covered the place staff go to report problems. That alone is worth a report.'),
    ],
    explanation:
      'A QR code hides its real link, so you cannot see where it goes before you scan. This one sits on top of the official reporting poster, which makes it look endorsed. The usual next step is a fake login or payment page that collects passwords or one-time codes.',
    hint: 'Read the poster underneath. Does the sticker belong there?',
    realWorld: SRC.pdrmQr,
    threatId: 'quishing',
  },
  {
    id: 'switch-default',
    title: 'Default login on the network switch',
    where: 'Network closet, switch front panel',
    look: ['A printed label on the switch.', 'It reads "mgmt: admin / admin (default)".'],
    isRisk: true, category: 'network', severity: 'high', likelihood: 3, impact: 5, owner: 'it',
    fixes: [
      fx('switch-default', 'change', 'Ask IT to set a unique admin password today, store it in the IT vault, remove the label and restrict who can reach the management interface.', true,
        'This closes the known password and shrinks who can even try. The vault keeps it available to the people who need it.'),
      fx('switch-default', 'peel', 'Peel the label off so nobody can read it.', false,
        '"admin / admin" is the factory default; it is published in the manual. Removing the label changes nothing.'),
      fx('switch-default', 'unplug', 'Unplug the switch until IT can look at it.', false,
        'That cuts the network for the whole floor an hour before payroll. The fix is the password, not the power.'),
    ],
    explanation:
      'Factory default logins are public knowledge, so anyone on the network can try them, and attackers do so automatically. Control of the switch lets someone watch or redirect traffic for the whole floor. The label only confirms that nobody ever changed it.',
    hint: 'The label says "default". Who else knows the default?',
    realWorld: SRC.cisaDefaults,
  },
  {
    id: 'spare-updates',
    title: 'Spare PC with updates paused',
    where: 'Spare desk by the filing cabinets',
    look: ['A spare PC, switched on and on the network.', 'The screen shows "Updates paused for 47 days".'],
    isRisk: true, category: 'patching', severity: 'medium', likelihood: 3, impact: 3, owner: 'it',
    fixes: [
      fx('spare-updates', 'patch', 'Report it to IT to resume updates and bring it into normal patch management, or take it off the network if nobody needs it.', true,
        'A spare machine still needs an owner. Either it gets patched like everything else, or it stops being reachable.'),
      fx('spare-updates', 'antivirus', 'Run a full antivirus scan on it.', false,
        'A scan may find nothing and the missing fixes remain. Antivirus does not replace security updates.'),
      fx('spare-updates', 'leave', 'Leave it; nobody uses the spare PC for real work.', false,
        'It is still on the network. An attacker only needs one weak machine to get a foothold.'),
    ],
    explanation:
      'Updates fix known weaknesses, and 47 days means more than a month of published fixes are missing. Machines that nobody owns are often the first ones attackers reach, because nobody notices them. It is a medium risk on its own, and a bigger one next to a found USB stick.',
    hint: 'Check the message on the spare screen. How long is too long?',
    realWorld: SRC.ncscDevices,
  },
  {
    id: 'shared-admin',
    title: 'Shared admin password note',
    where: 'Security desk, drawer area',
    look: ['A note taped inside the drawer area.', 'It reads "it-admin / Merbau123 — shared, do not change".'],
    isRisk: true, category: 'credentials', severity: 'high', likelihood: 4, impact: 5, owner: 'it',
    fixes: [
      fx('shared-admin', 'personal', 'Report it to IT: change the password now, then give each admin their own named account with MFA and retire the shared one.', true,
        'Changing it closes today’s exposure. Named accounts mean every admin action can be traced to a person.'),
      fx('shared-admin', 'stronger', 'Change it to a longer password and keep the note somewhere safer.', false,
        'Better than nothing, but it is still one password shared by many people, written down, with no way to tell who did what.'),
      fx('shared-admin', 'respect', 'Leave it, as the note says not to change it.', false,
        '"Do not change" is the problem. A weak, shared, written-down admin password is one of the most useful things an intruder can find.'),
    ],
    explanation:
      'This is an administrator password that is weak, shared and written down. Anyone who reads it gets admin rights, and because everyone uses the same account, nobody can tell afterwards who did what. Attackers guess passwords like "Merbau123" first because they follow the organisation’s name.',
    hint: 'What does "shared, do not change" tell you about how many people know it?',
    realWorld: SRC.cis5,
    threatId: 'password-reuse',
  },
  // ── decoys: these are fine
  {
    id: 'guest-wifi',
    title: 'Guest Wi-Fi password on display',
    where: 'Coffee machine, small sign',
    look: ['A small sign for visitors: network "Merbau-Guest" and this month’s password.', 'Underneath: "Guest Wi-Fi is separate from the staff network."'],
    isRisk: false, category: 'network', severity: 'low', likelihood: 2, impact: 2, owner: 'it',
    fixes: [
      fx('guest-wifi', 'keep', 'No change needed. Keep the guest network isolated from staff systems and rotate the guest code on schedule.', true,
        'The guest code is meant to be shared with visitors. Isolation is what protects staff systems.'),
      fx('guest-wifi', 'remove', 'Take the sign down and make visitors ask IT for the password.', false,
        'This adds work for everyone without protecting anything; the guest network cannot reach staff systems.'),
      fx('guest-wifi', 'same', 'Move visitors onto the staff Wi-Fi so there is only one network to manage.', false,
        'That would remove the separation that makes this acceptable in the first place.'),
    ],
    explanation:
      'A password on show looks alarming, but this one is meant for visitors and only opens a guest network that is kept apart from staff systems. Someone who uses it gets internet access and nothing more. This is an accepted, low risk, not a finding.',
    hint: 'Which network does this password open, and what can that network reach?',
  },
  {
    id: 'backup-notice',
    title: 'Backup notice on the operations display',
    where: 'Operations display, Finance side',
    look: ['The wall display shows "Backup BKP-FRI-1644 runs 16:44, approved change CHG-2210".'],
    isRisk: false, category: 'data', severity: 'low', likelihood: 1, impact: 2, owner: 'it',
    fixes: [
      fx('backup-notice', 'keep', 'No change needed. A scheduled backup with an approved change record is normal.', true,
        'It has a schedule, a job id and a change number. That is what a planned transfer looks like.'),
      fx('backup-notice', 'cancel', 'Ask IT to cancel the 16:44 backup because it is too close to payroll.', false,
        'Backups before payroll are a good thing. Cancelling one would leave you with less to recover from.'),
      fx('backup-notice', 'hide', 'Ask IT to stop showing job names on the display.', false,
        'A job name and change number reveal very little, and they help staff recognise normal activity.'),
    ],
    explanation:
      'A large data transfer can be a warning sign, but only when nobody approved it. This one has a schedule, a job id and an approved change number, which is exactly what a legitimate backup looks like. Knowing the normal pattern is what lets you spot the abnormal one later.',
    hint: 'Is there a change number? What would an unapproved transfer be missing?',
    threatId: 'data-exposure',
  },
  {
    id: 'locked-cabinet',
    title: 'Locked filing cabinets',
    where: 'Filing cabinets, back wall',
    look: ['Three grey filing cabinets, all locked.', 'No key in the locks, none on the desk nearby.'],
    isRisk: false, category: 'physical', severity: 'low', likelihood: 1, impact: 3, owner: 'manager',
    fixes: [
      fx('locked-cabinet', 'keep', 'No change needed. Paper records are locked and the key is not left out.', true,
        'This is what good practice looks like: locked, with the key kept elsewhere.'),
      fx('locked-cabinet', 'digitise', 'Ask Finance to scan everything and destroy the paper copies.', false,
        'That is a large project with its own risks, and nothing here is wrong today.'),
      fx('locked-cabinet', 'test', 'Try the drawers to make sure they are really locked.', false,
        'They are visibly locked and you have no reason to handle colleagues’ records. A glance is enough.'),
    ],
    explanation:
      'The cabinets hold paper records, and they are locked with no key left in or near them. A visitor would need the key or to force the lock, which would be obvious. This is good practice and worth recognising.',
    hint: 'Check the locks. Is there a key nearby?',
  },
  {
    id: 'report-poster',
    title: 'Official "Not sure? Report it." poster',
    where: 'Notice board by the lifts',
    look: ['The official IT poster: "Not sure? Report it." with the IT desk number.', 'The uncovered part is intact and up to date.'],
    isRisk: false, category: 'social', severity: 'low', likelihood: 1, impact: 1, owner: 'facilities',
    fixes: [
      fx('report-poster', 'keep', 'No change needed. Keep the poster up and checked, so staff know how to report.', true,
        'Clear reporting routes are a control in their own right. The only problem here is the sticker on top of it.'),
      fx('report-poster', 'remove', 'Take the poster down so it cannot be tampered with again.', false,
        'Removing it means staff lose the reporting number. Fix the tampering, keep the poster.'),
      fx('report-poster', 'replace', 'Replace it with a QR code that links to the reporting form.', false,
        'Teaching staff to scan QR codes on notice boards is the habit the fake sticker relies on.'),
    ],
    explanation:
      'The poster itself is exactly what you want: a simple way for staff to report something odd. The visible part is official and correct. Mark the sticker on top as the risk and the poster as fine.',
    hint: 'Separate the poster from what is stuck on it.',
  },
  {
    id: 'visitor-log',
    title: 'Visitor sign-in book',
    where: 'Reception desk, office entrance',
    look: ['The visitor book for today.', 'Two visitors, both signed in and signed out with times and host names.'],
    isRisk: false, category: 'physical', severity: 'low', likelihood: 1, impact: 2, owner: 'facilities',
    fixes: [
      fx('visitor-log', 'keep', 'No change needed. Visitors are signed in and out with a named host.', true,
        'Complete entries with hosts and times are what you want if something needs checking later.'),
      fx('visitor-log', 'badge', 'Ask Facilities to install badge readers for visitors this week.', false,
        'A large change with no problem to solve. The book is working.'),
      fx('visitor-log', 'call', 'Phone both visitors to confirm they really left.', false,
        'They signed out with times and a host. Calling them would be intrusive and unnecessary.'),
    ],
    explanation:
      'Every visitor today has a name, a host, and sign-in and sign-out times. If something were found later, this book is how you would know who was here. It is good practice, not a finding.',
    hint: 'Count the sign-ins and the sign-outs.',
  },
];

export const HOTSPOT_BY_ID: Record<HotspotId, Hotspot> = Object.fromEntries(HOTSPOTS.map((h) => [h.id, h])) as Record<HotspotId, Hotspot>;

/** Easy mode set (difficulty 1–2): the six most obvious risks and two decoys. */
export const EASY_SET: readonly HotspotId[] = [
  'sticky-password', 'unlocked-screen', 'usb-drop', 'door-propped', 'printer-payslips', 'shared-admin',
  'guest-wifi', 'locked-cabinet',
];

export const OWNER_LABEL: Record<Owner, string> = {
  me: 'Whoever finds it (any staff member)',
  manager: 'Line manager (Finance)',
  it: 'IT',
  facilities: 'Facilities',
};

export const CATEGORY_LABEL: Record<RiskCategory, string> = {
  credentials: 'Passwords and logins',
  physical: 'Physical access',
  data: 'Personal or sensitive data',
  device: 'Device and screen',
  social: 'Lures and social engineering',
  patching: 'Updates and patching',
  network: 'Network equipment',
};

// ───────────────────────────────── difficulty

/** Deterministic hotspot set for a difficulty. 1–2: easy set with hints. 3: all with hints. 4–5: all, no hints. */
export function hotspotsFor(difficulty: Difficulty): Hotspot[] {
  if (difficulty <= 2) return HOTSPOTS.filter((h) => EASY_SET.includes(h.id)).map((h) => ({ ...h }));
  if (difficulty === 3) return HOTSPOTS.map((h) => ({ ...h }));
  return HOTSPOTS.map(({ hint: _hint, ...rest }) => ({ ...rest }));
}

// ───────────────────────────────── rating helpers

export const ratingOf = (h: Pick<Hotspot, 'likelihood' | 'impact'>) => h.likelihood * h.impact;
export const ratingLabel = (rating: number): RatingLabel => (rating >= 15 ? 'High' : rating >= 8 ? 'Medium' : 'Low');
export const dueFor = (rating: number): Due => (rating >= 15 ? 'Today' : rating >= 8 ? 'This week' : 'This month');

const SEV_ORDER: Record<Severity, number> = { low: 0, medium: 1, high: 2 };
const grade = (n: number): Grade => (n >= 85 ? 'Strong' : n >= 65 ? 'Sound' : n >= 40 ? 'Partial' : 'Needs work');
const pct = (num: number, den: number) => (den === 0 ? 0 : Math.round((num / den) * 100));
const correctFixOf = (h: Hotspot) => h.fixes.find((f) => f.correct) as FixOption;

// ───────────────────────────────── scoring

/**
 * Score a notebook. `examined` lists hotspot ids the player looked at; an entry also counts as examined.
 * Only hotspots in the difficulty's set are scored (default 3 = all). Unknown ids are ignored; when an id
 * has several entries the last one wins.
 */
export function scoreRiskWalk(entries: NotebookEntry[], examined: string[], difficulty: Difficulty = 3): RiskWalkResult {
  const scope = hotspotsFor(difficulty).map((h) => HOTSPOT_BY_ID[h.id]);
  const byId = new Map<string, NotebookEntry>();
  for (const e of entries) byId.set(e.hotspotId, e);
  const seen = new Set<string>([...examined, ...byId.keys()]);

  const marks: EntryMark[] = scope.map((h) => markOne(h, byId.get(h.id), seen.has(h.id)));

  const risks = marks.filter((m) => m.isRisk);
  const decoys = marks.filter((m) => !m.isRisk);
  const found = risks.filter((m) => m.outcome === 'found');
  const missed = risks.filter((m) => m.outcome !== 'found');
  const decoysExamined = decoys.filter((m) => m.verdict !== undefined);
  const cleared = decoys.filter((m) => m.outcome === 'cleared');
  const falseAlarms = decoys.filter((m) => m.outcome === 'false-alarm');

  const spotAccuracy = pct(found.length + cleared.length, risks.length + decoysExamined.length);
  const judgementPts = found.reduce((a, m) => a + (m.categoryCorrect ? 0.5 : 0) + (m.severityMark === 'exact' ? 0.5 : m.severityMark === 'close' ? 0.25 : 0), 0);
  const judgement = pct(judgementPts, risks.length);
  const response = pct(found.filter((m) => m.fixCorrect).length, risks.length);
  const overall = Math.round(spotAccuracy * 0.4 + judgement * 0.3 + response * 0.3);

  const register = buildRegister(scope, marks);

  return {
    marks,
    totals: { spotAccuracy, judgement, response, overall },
    counts: {
      risks: risks.length, found: found.length, decoys: decoys.length, decoysExamined: decoysExamined.length,
      decoysCleared: cleared.length, falseAlarms: falseAlarms.length, missed: missed.length,
    },
    decoysCleared: cleared.map((m) => m.hotspotId),
    missed: missed.map((m) => m.hotspotId),
    falseAlarms: falseAlarms.map((m) => m.hotspotId),
    grade: grade(overall),
    didWell: didWellLines(marks),
    improvement: improvementLine(marks),
    register,
  };
}

function markOne(h: Hotspot, e: NotebookEntry | undefined, wasExamined: boolean): EntryMark {
  const fix = correctFixOf(h);
  const chosen = e?.fixId ? h.fixes.find((f) => f.id === e.fixId) : undefined;
  const base = {
    hotspotId: h.id, title: h.title, isRisk: h.isRisk, examined: wasExamined, verdict: e?.verdict,
    explanation: h.explanation, correctFix: fix.text, chosenFixWhy: chosen?.why,
  };

  if (!h.isRisk) {
    if (!e) {
      return { ...base, outcome: 'decoy-skipped', verdictCorrect: false, points: 0,
        feedback: wasExamined ? 'Looked at but not written up. It is fine, so it does not count against you.' : 'Not examined. It is fine, so it does not count against you.' };
    }
    if (e.verdict === 'fine') {
      return { ...base, outcome: 'cleared', verdictCorrect: true, fixCorrect: chosen ? chosen.correct : undefined, points: 1,
        feedback: 'Correctly cleared. This looks unusual but is acceptable as it stands.' };
    }
    return { ...base, outcome: 'false-alarm', verdictCorrect: false, points: 0,
      feedback: `False alarm. ${h.explanation}` };
  }

  if (!e) {
    return { ...base, outcome: 'missed-not-examined', verdictCorrect: false, points: 0,
      feedback: wasExamined ? 'Looked at but not written up, so it is missing from your notes.' : 'Not examined. Added to the register as found in review.' };
  }
  if (e.verdict === 'fine') {
    return { ...base, outcome: 'missed-marked-fine', verdictCorrect: false, points: 0,
      feedback: `Marked fine, but this is a risk. ${h.explanation}` };
  }

  const categoryCorrect = e.category === h.category;
  const severityMark: EntryMark['severityMark'] = !e.severity ? 'blank'
    : e.severity === h.severity ? 'exact'
    : Math.abs(SEV_ORDER[e.severity] - SEV_ORDER[h.severity]) === 1 ? 'close' : 'off';
  const fixCorrect = chosen?.correct === true;
  const ownerCorrect = e.owner === undefined ? undefined : e.owner === h.owner;
  const sevPts = severityMark === 'exact' ? 0.5 : severityMark === 'close' ? 0.25 : 0;
  const points = 0.4 + 0.3 * ((categoryCorrect ? 0.5 : 0) + sevPts) + (fixCorrect ? 0.3 : 0);

  const notes: string[] = ['Risk spotted.'];
  if (!categoryCorrect) notes.push(`Category: this is ${CATEGORY_LABEL[h.category].toLowerCase()}.`);
  if (severityMark === 'close' || severityMark === 'off') notes.push(`Severity is ${h.severity} (likelihood ${h.likelihood} × impact ${h.impact}).`);
  if (severityMark === 'blank') notes.push(`Severity left blank; it is ${h.severity}.`);
  if (!fixCorrect) notes.push(chosen ? `Fix: ${chosen.why}` : 'No fix chosen.');
  if (ownerCorrect === false) notes.push(`Who acts: ${OWNER_LABEL[h.owner]}.`);
  if (notes.length === 1) notes.push('Category, severity and fix all match.');

  return { ...base, outcome: 'found', verdictCorrect: true, categoryCorrect, severityMark, fixCorrect, ownerCorrect,
    points: Math.round(points * 100) / 100, feedback: notes.join(' ') };
}

function buildRegister(scope: Hotspot[], marks: EntryMark[]): RiskRegisterRow[] {
  const order = new Map(scope.map((h, i) => [h.id, i]));
  const rows = marks
    .filter((m) => m.isRisk)
    .map((m) => {
      const h = HOTSPOT_BY_ID[m.hotspotId];
      const rating = ratingOf(h);
      const row: RiskRegisterRow = {
        id: '', hotspotId: h.id, finding: h.title, location: h.where, category: h.category,
        likelihood: h.likelihood, impact: h.impact, rating, ratingLabel: ratingLabel(rating),
        owner: OWNER_LABEL[h.owner], action: correctFixOf(h).text, due: dueFor(rating),
        source: m.outcome === 'found' ? 'Walkthrough' : 'Found in review', status: 'Open',
      };
      return row;
    })
    .sort((a, b) => b.rating - a.rating || (order.get(a.hotspotId) ?? 0) - (order.get(b.hotspotId) ?? 0));
  return rows.map((r, i) => ({ ...r, id: `RR-${String(i + 1).padStart(3, '0')}` }));
}

function didWellLines(marks: EntryMark[]): string[] {
  const out: string[] = [];
  const found = marks.filter((m) => m.outcome === 'found');
  const risks = marks.filter((m) => m.isRisk);
  const cleared = marks.filter((m) => m.outcome === 'cleared');
  const falseAlarms = marks.filter((m) => m.outcome === 'false-alarm');
  if (risks.length > 0 && found.length === risks.length) out.push(`Found all ${risks.length} risks on the floor.`);
  else if (found.length >= Math.ceil(risks.length / 2) && found.length > 0) out.push(`Found ${found.length} of ${risks.length} risks.`);
  const hi = found.filter((m) => HOTSPOT_BY_ID[m.hotspotId].severity === 'high');
  const allHigh = risks.filter((m) => HOTSPOT_BY_ID[m.hotspotId].severity === 'high');
  if (allHigh.length > 0 && hi.length === allHigh.length) out.push('Caught every high-severity risk before payroll.');
  if (cleared.length > 0 && falseAlarms.length === 0) out.push(`Cleared ${cleared.length} thing${cleared.length === 1 ? '' : 's'} that looked odd but were fine, with no false alarms.`);
  const goodFixes = found.filter((m) => m.fixCorrect).length;
  if (found.length > 0 && goodFixes === found.length) out.push('Chose the best fix for every risk you found.');
  const owners = found.filter((m) => m.ownerCorrect === true).length;
  if (owners >= 3 && found.every((m) => m.ownerCorrect !== false)) out.push('Sent each finding to the right person.');
  return out;
}

function improvementLine(marks: EntryMark[]): string {
  const byRating = (a: EntryMark, b: EntryMark) => ratingOf(HOTSPOT_BY_ID[b.hotspotId]) - ratingOf(HOTSPOT_BY_ID[a.hotspotId]);
  const missedFine = marks.filter((m) => m.outcome === 'missed-marked-fine').sort(byRating)[0];
  if (missedFine) return `Look again at "${missedFine.title}". ${HOTSPOT_BY_ID[missedFine.hotspotId].explanation.split('. ')[0]}.`;
  const missed = marks.filter((m) => m.outcome === 'missed-not-examined').sort(byRating)[0];
  if (missed) return `Walk the whole floor next time. You did not write up "${missed.title}" (${HOTSPOT_BY_ID[missed.hotspotId].where}).`;
  const fa = marks.find((m) => m.outcome === 'false-alarm');
  if (fa) return `"${fa.title}" was fine. Before calling something a risk, ask what an attacker could actually do with it.`;
  const wrongFix = marks.filter((m) => m.outcome === 'found' && !m.fixCorrect).sort(byRating)[0];
  if (wrongFix) return `For "${wrongFix.title}", the best fix is: ${wrongFix.correctFix}`;
  const wrongJudge = marks.find((m) => m.outcome === 'found' && (!m.categoryCorrect || m.severityMark !== 'exact'));
  if (wrongJudge) {
    const h = HOTSPOT_BY_ID[wrongJudge.hotspotId];
    return `"${wrongJudge.title}" is ${CATEGORY_LABEL[h.category].toLowerCase()}, ${h.severity} severity: likelihood ${h.likelihood} × impact ${h.impact}.`;
  }
  const wrongOwner = marks.find((m) => m.ownerCorrect === false);
  if (wrongOwner) return `For "${wrongOwner.title}", the person to act is: ${OWNER_LABEL[HOTSPOT_BY_ID[wrongOwner.hotspotId].owner]}.`;
  return 'Next time, fill in "who should act" for every finding so the register is ready to hand over.';
}

// ───────────────────────────────── export

export const REGISTER_COLUMNS = ['ID', 'Finding', 'Location', 'Category', 'Likelihood', 'Impact', 'Rating', 'Rating label', 'Owner', 'Action', 'Due', 'Source', 'Status'] as const;

const csvCell = (v: string | number) => {
  const s = String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** RFC 4180-style CSV with a header row and CRLF line endings. */
export function registerToCsv(rows: RiskRegisterRow[]): string {
  const lines = [REGISTER_COLUMNS.join(',')];
  for (const r of rows) {
    lines.push([r.id, r.finding, r.location, CATEGORY_LABEL[r.category], r.likelihood, r.impact, r.rating, r.ratingLabel, r.owner, r.action, r.due, r.source, r.status]
      .map(csvCell).join(','));
  }
  return lines.join('\r\n') + '\r\n';
}
