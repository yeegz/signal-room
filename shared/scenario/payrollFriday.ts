// First Day / Payroll Friday — authored, deterministic case data.
// Every identity, host, IP and domain is fictional (RFC 5737 ranges, .example domains).
// Placeholders {first} {name} {user} {asset} {host} {port} {desk} resolve to whichever
// employee opened the lure ("the subject"): the player (Rin) if they clicked, else Amina.
import type { Asset, Employee, Evidence, EventTrigger, Room, TutorialStep, VariantId } from '../types';
import { t } from '../time';

export const SCENARIO_ID = 'payroll-friday';
export const STAGE1_START = t('16:24:00');
export const LURE_AT = t('16:31:00');
export const START = t('16:42:00');
export const PAYROLL_CLOSE = t('17:00:00');
export const SHIFT_END = t('17:10:00');
/** Game seconds per real second while the clock runs. */
export const CLOCK_SPEED = 2;

/** Company policy lives in configuration, not code. One clearly fictional policy. */
export const POLICY = {
  org: 'Merbau University',
  team: 'IT Security',
  reportRoute: 'Press "Report" in Mail, or call the IT Helpdesk on ext. 4400.',
  helpdesk: 'ext. 4400',
  verify: 'Verify unexpected requests by calling the sender back on the number in the staff directory, never a number or link inside the message.',
  software: 'Install software only from Merbau Software Centre.',
  afterMistake: 'If you clicked or typed something you shouldn\'t have, report it straight away. Speed matters more than blame.',
  permissions: {
    employee: 'Report, describe what happened, verify through approved channels, confirm your own devices and access.',
    trainee: 'Investigate records, isolate devices, secure accounts, verify recovery. Every action is logged.',
  },
  directory: [
    { id: 'payroll-office', name: 'Payroll Office', ext: '4410' },
    { id: 'helpdesk', name: 'IT Helpdesk', ext: '4400' },
    { id: 'hr', name: 'HR · Tan Hui Min', ext: '4420' },
  ],
};

export const rooms: Room[] = [
  { id: 'floor', name: 'Level 3 office' },
  { id: 'closet', name: 'Network closet' },
];

export const employees: Employee[] = [
  { id: 'rin', name: 'Rin Hassan', job: 'Payroll assistant · first day', goal: 'Get through the first afternoon', deskId: 'desk.rin', assetId: 'UA-1147' },
  { id: 'amina', name: 'Amina Rahman', job: 'Payroll lead', goal: 'Submit December payroll before the 17:00 cut-off', deskId: 'desk.amina', assetId: 'UA-1417' },
  { id: 'daniel', name: 'Daniel Wong', job: 'Web developer', goal: 'Ship staff search before the 17:00 release freeze', deskId: 'desk.daniel', assetId: 'UA-1174' },
];

export const assets: Asset[] = [
  { id: 'SEC-0001', label: 'Security desk', hostname: 'SEC-WS-0001', port: 'P1', room: 'floor' },
  { id: 'UA-1147', label: "Rin's PC", hostname: 'FIN-WS-1147', owner: 'rin', port: 'P2', room: 'floor' },
  { id: 'UA-1417', label: "Amina's PC", hostname: 'FIN-WS-1417', owner: 'amina', port: 'P3', room: 'floor' },
  { id: 'UA-1174', label: "Daniel's PC", hostname: 'DEV-WS-1174', owner: 'daniel', port: 'P4', room: 'floor' },
  { id: 'UA-1190', label: 'Spare workstation', hostname: 'SPARE-WS-1190', port: 'P5', room: 'floor' },
];
export const SWITCHABLE = ['UA-1147', 'UA-1417', 'UA-1174', 'UA-1190'];

export type SubjectId = 'rin' | 'amina';
export const SUBJECTS: Record<SubjectId, Record<string, string>> = {
  rin: { first: 'Rin', name: 'Rin Hassan', user: 'rin.hassan', asset: 'UA-1147', host: 'FIN-WS-1147', port: 'P2', desk: 'the new-starter desk', witness: 'Amina', witnessId: 'amina' },
  amina: { first: 'Amina', name: 'Amina Rahman', user: 'amina.rahman', asset: 'UA-1417', host: 'FIN-WS-1417', port: 'P3', desk: 'the payroll lead desk by the window', witness: 'Rin', witnessId: 'rin' },
};

export const TRUTH: Record<VariantId, { endpoint: 'blocked' | 'executed'; account: 'legitimate' | 'compromised'; outbound: 'legitimate' | 'attacker' }> = {
  A: { endpoint: 'blocked', account: 'legitimate', outbound: 'legitimate' },
  B: { endpoint: 'executed', account: 'compromised', outbound: 'attacker' },
};

/** The lure the player sees in Stage 1 (identical in both variants). */
export const LURE = {
  from: 'Payroll Office <payroll-notice@merbau-payrol1.example>',
  fromDisplay: 'Payroll Office',
  replyTo: 'payroll-notice@merbau-payrol1.example',
  subject: 'Updated December payroll schedule: action needed',
  time: '16:31',
  body: [
    'Hi team,',
    'Due to the bank holiday, December payroll closes early. Please open the attached updated schedule and confirm your cost-centre codes before 17:00 today, or your staff may be paid late.',
    'Questions? Call the payroll hotline on +60 3-0000 0000.',
    'Payroll Office · Merbau University',
  ],
  attachment: 'Dec_Payroll_Update.zip',
  tells: [
    'The address is merbau-payrol1.example. That is a digit one, and it is not merbau.example.',
    'It creates urgency ("before 17:00 today") and asks you to open an attachment.',
    'The hotline number is in the message itself. The approved route is the staff directory.',
  ],
};

/** Legitimate everyday mail (noise that is not malicious). */
export const INBOX_NOISE = [
  { id: 'm-welcome', from: 'Amina Rahman', subject: 'Welcome to Payroll!', time: '16:02', body: ['Welcome, Rin! Your desk is next to mine. Shout if anything looks odd. The helpdesk is ext. 4400.'] },
  { id: 'm-practice', from: 'IT Helpdesk', subject: 'Practice: report this test message', time: '16:20', practice: true, body: ['This is a practice message from IT. Use the Report button to see how reporting works. Nothing bad happens.'] },
  { id: 'm-claims', from: 'Tan Hui Min (HR)', subject: 'Claims form for December?', time: '16:26', body: ['Hi Rin, could you send me the December claims form from the payroll portal? Thanks!'] },
  { id: 'm-backup', from: 'Backup scheduler', subject: 'BKP-FRI-1644 runs at 16:44 today', time: '15:00', body: ['Weekly backup FIN-FS-01 → VAULT-2. Expect a high-volume network alert. Approved change CHG-2210.'] },
];

/** Facts the employee can include in a report. truth() decides which are true. */
export const REPORT_FACTS = [
  { id: 'lookalike', text: 'The sender address is merbau-payrol1.example, not merbau.example' },
  { id: 'opened', text: 'I opened the attachment' },
  { id: 'not-opened', text: 'I did not open the attachment' },
  { id: 'vanished', text: 'The file disappeared after I opened it' },
  { id: 'reverify', text: 'A window asked me to re-verify my login' },
  { id: 'typed', text: 'I typed my password into that window' },
  { id: 'from-payroll', text: 'The email came from the real Payroll Office' },
  { id: 'slow', text: 'My computer has been slow all day' },
];

export const evidence: Evidence[] = [
  {
    id: 'E-REPORT-01',
    title: "Employee's report",
    kind: 'testimony',
    source: 'sec.queue',
    roles: ['trainee'],
    dynamic: 'employeeReport',
    body: {},
  },
  {
    id: 'E-MAIL-01',
    title: 'Payroll scam email: delivery record',
    kind: 'delivery',
    source: 'sec.mail',
    roles: ['trainee'],
    body: {
      common: {
        lines: [
          '16:31:04  DELIVERED   from payroll-notice@merbau-payrol1.example',
          '          subject     "Updated December payroll schedule: action needed"',
          '          attachment  Dec_Payroll_Update.zip (14 KB) → Dec_Payroll_Update.js',
          '          recipients  7 (Finance list, incl. amina.rahman, rin.hassan)',
          '          auth        SPF/DKIM/DMARC pass for the lookalike domain itself',
          '          verdict     not flagged at delivery',
        ],
        establishes: ['A payroll scam email reached 7 Finance inboxes at 16:31.', 'The sender only imitates Merbau ("payrol1" ends in a digit one).'],
        doesNotEstablish: ['Whether anyone opened it.', 'Whether anything ran on a workstation.'],
        pinSummary: 'Scam email from merbau-payrol1.example delivered 16:31 to 7 Finance inboxes.',
        plain: 'Delivered only means **the email arrived**. It says nothing about whether it was opened or run.',
      },
    },
  },
  {
    id: 'E-MAIL-02',
    title: 'Who opened the scam email',
    kind: 'delivery',
    source: 'sec.mail',
    roles: ['trainee'],
    dynamic: 'openers',
    body: {},
  },
  {
    id: 'E-EDR-01',
    title: 'Endpoint agent on {asset}',
    kind: 'execution',
    source: 'subject.pc',
    roles: ['trainee'],
    body: {
      A: {
        lines: [
          '16:39:12  FILE        Dec_Payroll_Update.js written to Downloads',
          '16:39:12  POLICY      script-from-attachment rule: BLOCKED before launch',
          '16:39:13  QUARANTINE  Dec_Payroll_Update.js moved to quarantine',
          '16:39:13  PROCESS     none started from this file',
          '16:40:02  NETWORK     no new outbound destinations',
        ],
        establishes: ['The file reached the PC (download).', 'Policy blocked it before launch. Nothing ran. Quarantine is why the file "vanished".'],
        doesNotEstablish: ['Whether a password was typed anywhere else.'],
        pinSummary: '{asset}: scam email blocked before launch, quarantined. No process ran.',
        plain: 'The security software **stopped the file** before it could do anything.',
      },
      B: {
        lines: [
          '16:39:12  FILE        Dec_Payroll_Update.js written to Downloads',
          '16:39:12  POLICY      script-from-attachment rule: AUDIT ONLY (exception FIN-LEGACY)',
          '16:39:12  PROCESS     wscript.exe → Dec_Payroll_Update.js   UNTRUSTED · RAN',
          '16:39:20  PROCESS     child msedge.exe --app=https://merbau-sso.payrol1.example/verify',
          '16:39:31  FILE        browser session cookies read by wscript.exe',
          '16:39:41  FILE        Dec_Payroll_Update.js deleted by its own process',
          '16:40:05  NETWORK     {asset} → 198.51.100.23:443 every 60 s (still active)',
        ],
        establishes: ['An untrusted script ran on {asset}. This is execution, not just delivery.', 'It showed a fake sign-in window, read browser session cookies, and keeps calling 198.51.100.23.'],
        doesNotEstablish: ['Whether the stolen session was used. That is in identity logs.'],
        pinSummary: '{asset}: untrusted script RAN 16:39, read session cookies, still calling out.',
        plain: '**The file ran.** An old exception told the security software to watch instead of block.',
      },
    },
  },
  {
    id: 'E-TAG',
    title: 'Asset tag on {first}\'s PC',
    kind: 'device',
    source: 'subject.tag',
    roles: ['employee', 'trainee'],
    body: {
      common: {
        lines: ['ASSET  {asset}', 'HOST   {host}', 'PORT   {port} (network closet)', 'OWNER  {name}'],
        establishes: ["{first}'s tower is {asset} on closet port {port}."],
        doesNotEstablish: ['Anything about what happened on it.'],
        pinSummary: "{first}'s PC is {asset} on closet port {port}.",
        plain: 'The asset tag is the **ID sticker** on a PC: it names the exact machine. Read it, don\'t guess.',
      },
    },
  },
  {
    id: 'E-SIGNIN-01',
    title: 'Sign-ins for {user}, 16:40–16:42',
    kind: 'identity',
    source: 'sec.identity',
    roles: ['trainee'],
    body: {
      A: {
        lines: [
          '16:41:02  SUCCESS  risk: MEDIUM (unfamiliar location)   session S-4C1',
          '          device iPhone 15 · registered, compliant',
          '          ip     192.0.2.140 · campus guest Wi-Fi',
          '          app    Payroll Calendar · mfa: number match approved',
        ],
        establishes: ['The flagged sign-in came from the registered iPhone on campus Wi-Fi.'],
        doesNotEstablish: ['Who was holding the phone. Confirm by calling {first} back on the directory number.'],
        pinSummary: '16:41 flagged sign-in = registered iPhone on campus Wi-Fi (S-4C1).',
        plain: 'A risk flag means **unusual**, not proven bad. Check with the person on **a number you already trust**.',
      },
      B: {
        lines: [
          '16:41:02  SUCCESS  risk: none        session S-4C1',
          '          device iPhone 15 · registered · ip 192.0.2.140 campus Wi-Fi · Payroll Calendar',
          '16:41:07  SUCCESS  risk: MEDIUM (unfamiliar location)   session S-7Q2',
          '          device Windows · Edge · NOT registered',
          '          ip     203.0.113.77 · hosting provider, not campus',
          '          mfa    satisfied by replayed session token from 16:39:58',
        ],
        establishes: ['Two sign-ins: the registered iPhone, and S-7Q2 from an unregistered device at 203.0.113.77.'],
        doesNotEstablish: ['That S-7Q2 is not {first}. A flag alone is not proof. Call back, and check what S-7Q2 did.'],
        pinSummary: '16:41 flagged sign-in S-7Q2: unregistered Windows device at 203.0.113.77.',
        plain: 'One of these is the phone. The flagged one is a different device on a non-campus network.',
      },
    },
  },
  {
    id: 'E-AUTH-01',
    title: 'Sign-in methods for {user}',
    kind: 'identity',
    source: 'sec.identity',
    roles: ['trainee'],
    availableAt: t('16:46:00'),
    body: {
      A: {
        lines: ['METHODS  Authenticator · iPhone 15', '         SMS fallback · +60 1x-xxx 4471', 'CHANGES  none in the last 30 days'],
        establishes: ['No sign-in method was added or changed.'],
        doesNotEstablish: ['That no other account was targeted.'],
        pinSummary: 'No new sign-in methods on {user}.',
        plain: 'Attackers often add their own sign-in method to come back later. **Nothing like that here.**',
      },
      B: {
        lines: ['16:44:05  METHOD ADDED  Authenticator app "SM-A155F"', '          by session S-7Q2 · ip 203.0.113.77', 'EXISTING  Authenticator · iPhone 15 · SMS fallback'],
        establishes: ['Session S-7Q2 registered its own sign-in method, "SM-A155F".'],
        doesNotEstablish: ['Whether {first} added it. Ask them.'],
        pinSummary: 'S-7Q2 added authenticator "SM-A155F" at 16:44.',
        plain: 'The attacker added **a way back in** that still works after you sign them out.',
      },
    },
  },
  {
    id: 'E-AUDIT-01',
    title: 'Mailbox audit: {user}',
    kind: 'mailbox',
    source: 'sec.audit',
    roles: ['trainee'],
    availableAt: t('16:47:30'),
    body: {
      A: {
        lines: [
          '16:29:40  SEND   "December claims form" → tan.huimin · Outlook on {asset}',
          'ACCESS   only sessions from {asset} and the registered iPhone',
          'RULES    no inbox rules changed',
        ],
        establishes: ["Only {first}'s own devices touched the mailbox.", 'The message to Hui Min was the claims form, sent from {asset}.'],
        doesNotEstablish: ['Anything about other mailboxes.'],
        pinSummary: 'Mailbox clean: only {first}\'s devices. Hui Min\'s message = 16:29 claims form.',
        plain: 'An audit shows who did what in the mailbox. Here it is all expected activity.',
      },
      B: {
        lines: [
          '16:29:40  SEND   "December claims form" → tan.huimin · Outlook on {asset}',
          '16:43:10  MailItemsAccessed   session S-7Q2 · 214 items (Finance folder)',
          '16:45:00  SEND   "Please review updated payroll form" → tan.huimin + 11 · session S-7Q2',
          '16:46:22  NEW RULE "RSS": hide mail containing "payroll" or "form" · session S-7Q2',
        ],
        establishes: ['S-7Q2 read 214 items, sent the 16:45 message, and hid replies.', 'The 16:29 claims form was genuine.'],
        doesNotEstablish: ['Whether anything beyond the 214 items left. Scope is still open.'],
        pinSummary: 'S-7Q2 read 214 items, sent the 16:45 message, hid replies. 16:29 was genuine.',
        plain: 'Both messages say "from {first}", but **only one came from their PC**.',
      },
    },
  },
  {
    id: 'E-TRACE-01',
    title: 'Message trace: what Hui Min received',
    kind: 'outbound',
    source: 'sec.trace',
    roles: ['trainee'],
    availableAt: t('16:45:30'),
    body: {
      A: {
        lines: [
          '16:29:40  {user} → tan.huimin   "December claims form"',
          '          client Outlook on {asset} · link https://payroll.merbau.example/claims',
          '(no other messages from {user} since 16:30)',
        ],
        establishes: ['Hui Min received one genuine message, the claims form, with an internal link.'],
        doesNotEstablish: ['Nothing about the scam email itself.'],
        pinSummary: "Hui Min's message: genuine 16:29 claims form, internal link.",
        plain: 'This is ordinary work, and you can verify it.',
      },
      B: {
        lines: [
          '16:29:40  {user} → tan.huimin   "December claims form" · Outlook on {asset}',
          '16:45:00  {user} → tan.huimin + 11   "Please review updated payroll form"',
          '          client Mail web · session S-7Q2 · 203.0.113.77',
          '          link   https://merbau-sso.payrol1.example/form (same lookalike)',
        ],
        establishes: ['The 16:45 message Hui Min reported came from session S-7Q2, not from {asset}.'],
        doesNotEstablish: ['Which of the 12 recipients clicked.'],
        pinSummary: "Hui Min's 16:45 message came from S-7Q2 with the lookalike link.",
        plain: 'Same sender name, different source. **Where it really came from** is what matters.',
      },
    },
  },
  {
    id: 'E-CORR-01',
    title: 'Device correlation: {asset} → identity',
    kind: 'identity',
    source: 'sec.audit',
    roles: ['trainee'],
    requiresCorrelation: true,
    body: {
      A: {
        lines: [
          'FILTER  device {asset} ({host}) · 16:30–16:50',
          '16:39:13  endpoint: attachment blocked (forwarded by agent)',
          '16:39–16:50  web proxy: no credentials or cookies sent to outside sites',
        ],
        establishes: ["Nothing on {first}'s PC handed a password or session to an outside site."],
        doesNotEstablish: ['What happened on other devices.'],
        pinSummary: '{asset} sent no credentials or session anywhere.',
        plain: 'Matching the PC to the account **rules out a stolen sign-in**.',
      },
      B: {
        lines: [
          'FILTER  device {asset} ({host}) · 16:30–16:50',
          '16:39:31  session cookies read by wscript.exe (endpoint agent)',
          '16:39:33  {asset} → 198.51.100.23  upload 6 KB',
          '16:39:58  sign-in as {user} from 203.0.113.77 replaying that token (25 s later)',
          '16:41:07  session S-7Q2 issued to 203.0.113.77',
        ],
        establishes: ['A session token stolen from {asset} was replayed from 203.0.113.77 within 30 s.', 'This links the endpoint execution to session S-7Q2.'],
        doesNotEstablish: ['Whether other staff were affected on other PCs.'],
        pinSummary: 'Token stolen on {asset} at 16:39 was replayed to open S-7Q2.',
        plain: 'This links **the file ran** to **someone else is in the account**.',
      },
    },
  },
  {
    id: 'E-TALK-SUBJECT',
    title: "{first}'s account, in person",
    kind: 'testimony',
    source: 'subject.talk',
    roles: ['employee', 'trainee'],
    dynamic: 'subjectTestimony',
    body: {},
  },
  {
    id: 'E-CALLBACK',
    title: 'Trusted callback to {first}',
    kind: 'testimony',
    source: 'sec.phone',
    roles: ['trainee'],
    dynamic: 'callback',
    body: {},
  },
  {
    id: 'E-SENT',
    title: "{first}'s Sent folder, checked by {first}",
    kind: 'outbound',
    source: 'subject.sent',
    roles: ['employee', 'trainee'],
    availableAt: t('16:45:00'),
    body: {
      A: {
        lines: ['16:29  "December claims form" → Tan Hui Min      ✓ mine'],
        establishes: ['{first} confirms the only message to Hui Min is theirs.'],
        doesNotEstablish: ['Messages could be deleted from Sent. The trace is the stronger record.'],
        pinSummary: '{first}: the only message to Hui Min (16:29) is mine.',
      },
      B: {
        lines: ['16:29  "December claims form" → Tan Hui Min      ✓ mine', '16:45  "Please review updated payroll form" → Hui Min +11      ✗ not mine'],
        establishes: ['{first} did not write the 16:45 message.'],
        doesNotEstablish: ['Who did. The trace shows the session.'],
        pinSummary: '{first}: 16:45 "payroll form" message is NOT mine.',
      },
    },
  },
  {
    id: 'E-MEMORY',
    title: 'What you remember',
    kind: 'testimony',
    source: 'self.memory',
    roles: ['employee'],
    body: {
      common: {
        lines: ['16:41  You checked the payroll calendar on your iPhone, on campus Wi-Fi.', 'You have not used any other computer today.'],
        establishes: ['A phone sign-in at 16:41 is expected. A Windows sign-in is not.'],
        doesNotEstablish: ['Nothing. This is your own recollection.'],
        pinSummary: 'Rin: 16:41 iPhone calendar check was me; no other computer today.',
      },
    },
  },
  {
    id: 'E-TALK-DANIEL',
    title: "Daniel's release request",
    kind: 'context',
    source: 'daniel.talk',
    roles: ['employee', 'trainee'],
    body: {
      common: {
        lines: ['"Staff search is ready. Freeze starts at five. Can I get sign-off?"', '"My builds go from UA-1174 to the CI runners over the floor uplink."'],
        establishes: ["Daniel's work depends on UA-1174 and the FLOOR-3 uplink."],
        doesNotEstablish: ['Anything about the payroll incident.'],
        pinSummary: 'Daniel needs UA-1174 and the FLOOR-3 uplink for his 17:00 release.',
      },
    },
  },
  {
    id: 'E-TAG-DANIEL',
    title: "Asset tag on Daniel's PC",
    kind: 'device',
    source: 'daniel.pc',
    roles: ['employee', 'trainee'],
    body: {
      common: {
        lines: ['ASSET  UA-1174', 'HOST   DEV-WS-1174', 'PORT   P4 (network closet)', 'OWNER  Daniel Wong · Web team'],
        establishes: ["Daniel's tower is UA-1174. The same digits as UA-1147 and UA-1417, in a different order."],
        doesNotEstablish: ['Anything about the payroll incident.'],
        pinSummary: "Daniel's PC is UA-1174 on port P4.",
      },
    },
  },
  {
    id: 'E-SPARE-01',
    title: 'Spare workstation health check',
    kind: 'device',
    source: 'spare.pc',
    roles: ['trainee'],
    body: {
      common: {
        lines: ['ASSET  UA-1190 · SPARE-WS-1190 · port P5', 'IMAGE  reimaged Thu 4 Dec 15:20 from gold image FIN-26.11 · hash matches', 'AGENT  healthy · script-from-attachment rule: BLOCK', 'USERS  no sign-ins since reimage'],
        establishes: ['The spare is a clean, known-good build.'],
        doesNotEstablish: ["That the employee's account is safe to use on it."],
        pinSummary: 'Spare UA-1190 verified clean (gold image, agent healthy).',
        plain: 'Recovery means moving someone onto a PC **you have checked**, not just one that is switched on.',
      },
    },
  },
  {
    id: 'E-CLOSET-01',
    title: 'Floor switch and what depends on it',
    kind: 'service',
    source: 'closet.panel',
    roles: ['trainee'],
    body: {
      common: {
        lines: ['P1  SEC-0001  security desk (locked)', 'P2  UA-1147', 'P3  UA-1417', 'P4  UA-1174', 'P5  UA-1190', 'UPLINK FLOOR-3  every desk on this floor + backup route FIN-FS-01 → VAULT-2'],
        establishes: ['A port cuts one device. The FLOOR-3 uplink cuts every desk and the backup.'],
        doesNotEstablish: ['Which device is whose. Ports are labelled by asset tag only.'],
        pinSummary: 'Ports cut one device; FLOOR-3 uplink cuts all desks + backup.',
        plain: '**Cut off as little as possible** while still stopping the risk.',
      },
    },
  },
  {
    id: 'E-BACKUP-01',
    title: 'High-volume transfer alert',
    kind: 'service',
    source: 'wall.alerts',
    roles: ['employee', 'trainee'],
    availableAt: t('16:44:00'),
    body: {
      common: {
        lines: ['16:44:00  FIN-FS-01 → VAULT-2   4.1 GB/min   volume above baseline', '          job BKP-FRI-1644 · weekly · approved change CHG-2210', '          route FLOOR-3 uplink'],
        establishes: ['The loud transfer alert is the approved Friday backup.'],
        doesNotEstablish: ['Anything about the payroll incident.'],
        pinSummary: 'Loud 16:44 transfer alert = approved Friday backup BKP-FRI-1644.',
        plain: 'Not every alert is an attack. This one has **an approved change** behind it.',
      },
    },
  },
];

export const triggers: EventTrigger[] = [
  {
    id: 'EV-SUBJECT-REPORT', type: 'report', source: 'Helpdesk line', at: START,
    affects: ['subject'], visibility: 'public', evidenceRefs: ['E-REPORT-01', 'E-TALK-SUBJECT'],
    title: 'Someone in Finance opened something odd',
    detail: '"A payroll attachment did something weird and the file disappeared." The caller hung up before giving a name.',
    why: 'Someone on the floor opened the scam email. Interviews and the mail records show who.',
  },
  {
    id: 'EV-SIGNIN-ALERT', type: 'report', source: 'Identity protection', at: t('16:43:00'),
    affects: ['subject'], visibility: 'public', evidenceRefs: ['E-SIGNIN-01'],
    title: 'Risky sign-in: {user}', detail: 'Successful sign-in at 16:41 from an unfamiliar location. Risk: medium.',
    why: 'The identity provider flags sign-ins from places it has not seen for this user.',
  },
  {
    id: 'EV-BACKUP', type: 'scheduled', source: 'Backup scheduler', at: t('16:44:00'),
    affects: ['FIN-FS-01'], visibility: 'public', evidenceRefs: ['E-BACKUP-01'],
    title: 'Network: high volume FIN-FS-01 → VAULT-2', detail: '4.1 GB/min leaving the finance file server. Above baseline.',
    why: 'BKP-FRI-1644 runs every Friday at 16:44 under approved change CHG-2210.',
  },
  {
    id: 'EV-HUIMIN-CALL', type: 'report', source: 'Tan Hui Min (HR), helpdesk line', at: t('16:45:30'),
    affects: ['subject', 'huimin'], visibility: 'trainee', evidenceRefs: ['E-TRACE-01'],
    title: 'Helpdesk call: Hui Min', detail: '"I just got a message from {first} asking me to review a payroll form. Is that real?"',
    why: 'Hui Min received mail from {first}\'s address.', phone: true, waitsForTutorial: true,
  },
  {
    id: 'EV-DANIEL-REQ', type: 'scheduled', source: 'Daniel Wong', at: t('16:46:30'),
    affects: ['daniel', 'UA-1174'], visibility: 'public', evidenceRefs: ['E-TALK-DANIEL'],
    title: 'Release approval request', detail: 'Daniel wants sign-off to ship staff search before the 17:00 freeze.',
    why: 'The release freeze starts at 17:00.', request: true, resolvedWhen: 'requestHandled', waitsForTutorial: true,
  },
  {
    id: 'EV-AUDIT-READY', type: 'scheduled', source: 'Log pipeline', at: t('16:47:30'),
    affects: ['subject'], visibility: 'trainee', evidenceRefs: ['E-AUDIT-01', 'E-AUTH-01'],
    title: 'Mailbox audit ingested', detail: 'Mailbox and sign-in-method records up to 16:47 are now searchable.',
    why: 'Audit records reach the console about five minutes after the activity.',
  },
  {
    id: 'EV-SECOND-WAVE', type: 'consequence', source: 'Daniel Wong', at: t('16:50:00'), variants: ['B'], condition: 'attackerActive',
    affects: ['daniel', 'subject'], visibility: 'public', evidenceRefs: ['E-AUDIT-01'],
    title: 'Daniel got one too', detail: '"{first} just sent me a payroll form link as well. Is it legit?"',
    why: "Session S-7Q2 was still active at 16:50, so it kept sending from {first}'s mailbox.",
  },
  {
    id: 'EV-BEACON', type: 'consequence', source: 'Endpoint agent', at: t('16:52:00'), variants: ['B'], condition: 'endpointBeaconing',
    affects: ['subject'], visibility: 'public', evidenceRefs: ['E-EDR-01'],
    title: '{asset}: browser password store read', detail: "The script's child process read saved browser passwords on {asset}.",
    why: '{asset} was still connected 13 minutes after the script ran.',
  },
  {
    id: 'EV-ATTACKER-RETURNS', type: 'consequence', source: 'Identity protection', at: START, variants: ['B'], condition: 'attackerCanReturn',
    affects: ['subject'], visibility: 'public', evidenceRefs: ['E-AUTH-01'],
    title: 'New sign-in with SM-A155F', detail: '{user} signed in from 203.0.113.77 using authenticator SM-A155F (session S-9D4).',
    why: 'Sessions were revoked, but the authenticator the attacker registered was still on the account.',
  },
  {
    id: 'EV-SUBJECT-OFFLINE', type: 'consequence', source: '{name}', at: START, condition: 'subjectBlocked',
    affects: ['subject'], visibility: 'public', evidenceRefs: [],
    title: '{first} cannot work', detail: '"I can\'t reach the payroll system, and it closes at five!"',
    why: "{first}'s workstation or account was cut off.",
  },
  {
    id: 'EV-AMINA-OFFLINE', type: 'consequence', source: 'Amina Rahman', at: START, condition: 'aminaBystanderBlocked',
    affects: ['amina'], visibility: 'public', evidenceRefs: [],
    title: 'Amina lost her connection', detail: '"My PC just dropped off the network and I\'m mid-payroll!"',
    why: "Port P3 (UA-1417, Amina's PC) or the FLOOR-3 uplink was isolated, but Amina was not the affected employee.",
  },
  {
    id: 'EV-DANIEL-OFFLINE', type: 'consequence', source: 'Daniel Wong', at: START, condition: 'danielBlocked',
    affects: ['daniel'], visibility: 'public', evidenceRefs: ['E-TAG-DANIEL'],
    title: "Daniel's build dropped", detail: '"My PC just lost the network in the middle of the release build."',
    why: 'Port P4 (UA-1174) or the FLOOR-3 uplink was isolated.',
  },
  {
    id: 'EV-BACKUP-PAUSED', type: 'consequence', source: 'Backup scheduler', at: START, condition: 'backupPaused',
    affects: ['FIN-FS-01'], visibility: 'public', evidenceRefs: ['E-BACKUP-01'],
    title: 'Backup paused', detail: 'BKP-FRI-1644 cannot reach VAULT-2. Recovery point at risk.',
    why: 'The FLOOR-3 uplink carries the backup route.',
  },
  {
    id: 'EV-DANIEL-NUDGE', type: 'consequence', source: 'Daniel Wong', at: t('16:53:00'), condition: 'requestOpen',
    affects: ['daniel'], visibility: 'public', evidenceRefs: [],
    title: 'Daniel is still waiting', detail: '"Any word on the release? Seven minutes to freeze."',
    why: 'The release request was not acknowledged, deferred or delegated.',
  },
  // ── live events that arrive as difficulty rises (they change what a good response looks like)
  {
    id: 'EV-DIRECTOR-PRESSURE', type: 'report', source: 'Mr Lim, Finance Director (phone)', at: t('16:47:00'), minDifficulty: 3,
    affects: ['subject', 'amina'], visibility: 'public', evidenceRefs: [],
    title: 'Pressure from above', detail: '"Whatever you are doing, do not take any Finance PC offline before 17:00. Payroll cannot slip."',
    why: 'Real incidents come with pressure. Act on evidence, explain the scope, and keep payroll running where you can.', waitsForTutorial: true,
  },
  {
    id: 'EV-NEW-LAPTOP', type: 'report', source: 'Identity protection', at: t('16:49:00'), minDifficulty: 3,
    affects: ['daniel'], visibility: 'trainee', evidenceRefs: [],
    title: 'New device sign-in: daniel.wong', detail: 'First sign-in from DEV-LT-2207 on campus Wi-Fi. Risk: medium.',
    why: 'Not every alert is the incident. Daniel collected a replacement laptop from IT at 16:40 (ticket HD-5512).', waitsForTutorial: true,
  },
  {
    id: 'EV-FAKE-IT-CALL', type: 'consequence', source: '{name}', at: t('16:51:00'), minDifficulty: 4, variants: ['B'], condition: 'attackerActive',
    affects: ['subject'], visibility: 'public', evidenceRefs: [],
    title: '"IT" called {first}', detail: '{first}: "Someone from IT just rang my mobile asking me to read out the code on my phone. I said I would call back."',
    why: 'An attacker with a live session tries to talk past MFA. Real IT never asks for codes; call back through the directory.', waitsForTutorial: true,
  },
];

/** Stage 1: first day as an employee (solo; employee player in co-op). */
export const stage1Steps: TutorialStep[] = [
  { id: 'welcome', role: 'employee', title: 'First day', task: 'Amina is beside your desk. Click her to say hello.', hints: ['She is standing by your desk with a welcome card.', 'Hover her until she glows. Tab lists everything you can use.', 'Click her. Tab lists her too.'], doneWhen: 'welcomed', freezesClock: true },
  { id: 'phone', role: 'employee', title: 'Your desk phone', task: 'Your desk phone is ringing. Click the receiver to answer.', hints: ['The light on the phone is blinking.', 'Hover the receiver on your desk until it glows.', 'Click it, read the call, then hang up.'], doneWhen: 'welcomeCall', freezesClock: true },
  { id: 'practice', role: 'employee', title: 'Practise reporting', task: 'Click your monitor, open Mail, and **report the practice message** from IT.', hints: ['IT sent a harmless test so you can try the Report button.', 'Click your monitor, then open "Practice: report this test message".', 'Press Report, tick what you noticed, then Send report.'], doneWhen: 'practiceReported', freezesClock: true },
  { id: 'work', role: 'employee', title: 'Everyday work', task: 'In Mail, send Hui Min the December claims form she asked for.', hints: ['Not every email is a threat. This one is ordinary work.', 'Open the message from Tan Hui Min.', 'Use "Send claims form".'], doneWhen: 'claimsSent', freezesClock: true },
  { id: 'lure', role: 'employee', title: 'Spot it', task: 'A new payroll email just arrived. **Check who really sent it** before you act on it.', hints: ['Who really sent it? Expand the sender details and read the full address.', 'Unsure? Call the Payroll Office from the directory, not from the email.', 'If it looks wrong, press Report. If you already clicked, report that too.'], doneWhen: 'stage1Reported', freezesClock: true },
];

/** Co-op "Two Desks": the new starter and the new on-call trainee share their first hour. */
export const coopStage1Steps: TutorialStep[] = [
  { id: 'handover', role: 'both', title: 'Two first days', task: 'Employee: click Amina to say hello. IT trainee: click the handover note on the security desk.', hints: ['Talk out loud the whole time. Neither of you can see the other screen.', 'Employee: Amina is beside your desk. Trainee: the note is on the security desk.', 'Hover it until it glows, then click it.'], doneWhen: 'coopHandover', freezesClock: true },
  { id: 'welcome-call', role: 'both', title: 'The welcome call', task: 'IT trainee: phone ext. 4431 from the security desk. Employee: answer your ringing phone.', hints: ['The handover note has a welcome script. Trainee, read it to your partner.', 'Trainee: the desk phone is beside the keyboard. Employee: the receiver is on your desk.', 'Trainee: click the phone and choose "Welcome call". Employee: click your receiver.'], doneWhen: 'welcomeCall', freezesClock: true },
  { id: 'practice', role: 'both', title: 'A report, end to end', task: 'Employee: report the practice message in Mail. IT trainee: thank and close it in the Queue.', hints: ['This is a harmless test so you both see a report travel.', 'Employee: Mail is on your monitor. Trainee: Queue is on the centre monitor.', 'Employee presses Report. Trainee presses "Thank and close". That reply is what makes people report again.'], doneWhen: 'practiceAcked', freezesClock: true },
  { id: 'work', role: 'both', title: 'Ordinary Friday', task: 'Employee: send Hui Min the December claims form. IT trainee: keep an eye on the Queue.', hints: ['Ordinary work makes noise too. Not every message is a threat.', 'Employee: open the message from Tan Hui Min.', 'Employee: use "Send claims form". Trainee: nothing to do yet.'], doneWhen: 'claimsSent', freezesClock: true },
  { id: 'lure', role: 'both', title: 'Spot it', task: 'Employee: check the new payroll email before acting. IT trainee: open the case when the report lands.', hints: ['Employee: who really sent it? Expand the sender details.', 'Employee: verify by calling through the directory, not the message.', 'Employee: press Report, even after a click. Trainee: open the case once it lands.'], doneWhen: 'stage1Reported', freezesClock: true },
];

/** The IT on-call trainee the player becomes in Stage 2 (solo) or plays from the start (co-op). */
export const TRAINEE = { name: 'Arif Hakim', first: 'Arif', job: 'IT security trainee, first on-call shift', ext: '4400' };

export const HANDOVER_NOTE = [
  'Shift handover, Fri 16:20. From Marcus (IT security lead), to Arif (on call until 17:10).',
  '1. New starter today: Rin Hassan, payroll assistant, ext. 4431, desk UA-1147. Give them the welcome call.',
  '   Script: "Welcome to Merbau. If anything looks odd, press Report in Mail or call 4400. If you click something by mistake, report it straight away. Nobody gets in trouble for reporting."',
  '2. Payroll closes at 17:00 today. Amina (payroll lead, UA-1417) must not lose her PC unless the evidence says so.',
  '3. Backup BKP-FRI-1644 runs 16:44 to about 16:58 over the FLOOR-3 uplink. Do not pull the uplink.',
  '4. Daniel (web, UA-1174) may ask you to review the staff-search release. It can wait for an incident.',
  '5. Similar tags on this floor: UA-1147, UA-1417, UA-1174. Read the tag before you touch a port.',
  '6. You may isolate a single port, revoke sessions, remove sign-in methods, reset passwords. Ask before anything wider.',
];

/** Stage 2 guided response (solo first run). */
export const soloTutorial: TutorialStep[] = [
  { id: 'spot', role: 'trainee', title: 'Spot', task: 'Open the **security desk** and read what came in: the report, then **who got the email**.', hints: ['Start with what was reported and what the mail system saw.', 'The security desk has three monitors. Click the centre one.', 'In Queue read "Employee\'s report". In Mail read "Payroll scam email: delivery record".'], doneWhen: 'foundMail', freezesClock: true },
  { id: 'identify', role: 'trainee', title: 'Spot: who opened it?', task: 'Interview Rin, Amina and Daniel. Then, at the security desk, name **who opened it** and **where it came from**.', hints: ['People remember different parts. Talk to everyone before you decide.', 'Click each person. Then open the Queue on the centre security monitor.', 'Whose file vanished after they opened it? Mail records also show who extracted the attachment.'], doneWhen: 'identified', freezesClock: true },
  { id: 'understand', role: 'trainee', title: 'Understand', task: '**Opening a file is not the same as it running.** Click {first}\'s PC and read what its security software saw.', hints: ['Did the attachment actually run? Only the PC itself can say.', 'Go to {first}\'s desk (camera keys 1–5). The tower is beside it.', 'Click the tower and read "Endpoint agent on {asset}".'], doneWhen: 'foundEdr', freezesClock: true },
  { id: 'trace', role: 'trainee', title: 'Understand: trace the source', task: 'Note the ID sticker (asset tag) on that PC, then pick **that same ID** in the Audit tab at the security desk.', hints: ['The asset tag links the PC to the account that signed in.', 'The tag is on the tower. Then, at the security desk, open Audit.', 'Choose {asset} in Audit. Watch out for similar tags.'], doneWhen: 'correlated', freezesClock: true },
  { id: 'pin', role: 'trainee', title: 'Build the chain', task: 'Open the case file (C) and pin the records that show **how this started**.', hints: ['A case is a chain of facts, not a feeling.', 'Open the case file (C).', 'Pin the delivery record and the endpoint record. The chain strip fills in as you pin.'], doneWhen: 'pinnedChain', freezesClock: true },
  { id: 'respond', role: 'trainee', title: 'Respond at the right scope', task: 'Did the file run? If it was blocked, record that in Findings and **leave the PC online**. If it ran, **collect its evidence first**, then cut off **only that PC** at its port in the network closet.', hints: ['What did the endpoint record say: blocked, or ran? Cutting off a clean PC only stops someone working.', 'If it ran: press Collect triage package on that PC first, so the evidence survives. Ports in the closet are labelled by asset tag.', 'Hold E on port {port}. Leave the FLOOR-3 uplink alone: it takes every desk offline.'], doneWhen: 'respondedEndpoint', freezesClock: true },
  { id: 'recover', role: 'trainee', title: 'Recover', task: 'Get {first} working again: **check the spare PC is healthy**, then move them onto it.', hints: ['Containment that stops payroll is a problem of its own.', 'The spare is the empty desk by the plants. Click its tower.', 'Read the health check, then authorise the move to the spare.'], doneWhen: 'subjectWorking', freezesClock: true },
];

/** Hands-on path (Lessons 1 and 2): every step is something you do in the office. No question cards.
 *  Steps that the evidence makes unnecessary (a blocked file needs no bag, no cable pull) complete themselves. */
export const handsTutorial: TutorialStep[] = [
  { id: 'h-meet', role: 'trainee', title: 'Spot: hear it first-hand', task: '{first} is waiting at the security desk. **Talk to them** and find out what happened.', hints: ['{first} is the person who needs you most right now.', 'Click {first} to start the interview.', 'Thank them for reporting, then ask open questions.'], doneWhen: 'metSubject', freezesClock: true },
  { id: 'h-witness', role: 'trainee', title: 'Spot: a second view', task: '{witness} sits beside {first}. **Ask {witness} what they saw.**', hints: ['One person\'s memory is a lead. Two that agree is closer to a fact.', 'Click {witness} at their desk.', 'Ask about the 16:31 email, and what happened around them.'], doneWhen: 'metWitness', freezesClock: true },
  { id: 'h-scene', role: 'trainee', title: 'Understand: did it run?', task: 'Go to **{first}\'s PC**. Click the tower and watch what the file did.', hints: ['Opening a file is not the same as it running. Only the PC can say.', 'The tower is beside {first}\'s desk.', 'Click the tower and read "Endpoint agent on {asset}".'], doneWhen: 'foundEdr', freezesClock: true },
  { id: 'h-bag', role: 'trainee', title: 'Respond: save the evidence', task: '**Bag and seal the evidence** on {first}\'s PC before anything changes.', hints: ['Evidence first. A restart or a pulled cable changes what the PC remembers.', 'Open {first}\'s tower again.', 'Use the evidence bag: collect, seal, sign.'], doneWhen: 'handsBagged', freezesClock: true },
  { id: 'h-cut', role: 'trainee', title: 'Respond: cut off one PC', task: 'Read the **asset tag** on the tower. In the **network closet**, pull **only that cable**.', hints: ['Three tags on this floor look alike. Read every digit.', 'The network closet is the cabinet with the patch panel.', 'Pull port {port} ({asset}). Leave the FLOOR-3 uplink in.'], doneWhen: 'handsCut', freezesClock: true },
  { id: 'h-account', role: 'trainee', title: 'Respond: the account', task: 'Back at the **security desk**: check {first}\'s account and deal with what you find.', hints: ['A stolen password outlives a pulled cable.', 'Click the security desk. It opens on the Sign-ins screen.', 'If a stranger\'s phone is there: remove it, sign out every session, reset the password. If not, call {first} back to confirm the sign-in.'], doneWhen: 'handsAccount', freezesClock: true },
  { id: 'h-audit', role: 'trainee', title: 'Respond: what they left behind', task: 'On the **Audit** screen, filter by the PC\'s asset tag and **remove what the attacker left**.', hints: ['Attackers hide their tracks inside the mailbox.', 'Security desk, Audit screen. Pick the tag you read on the tower.', 'Remove the inbox rule "RSS".'], doneWhen: 'handsAudit', freezesClock: true },
  { id: 'h-daniel', role: 'trainee', title: 'Respond: it spread', task: 'The attacker sent the scam on **from {first}\'s real account**. Daniel got one. **Go and check on Daniel.**', hints: ['A message from a real colleague is far more convincing.', 'Daniel sits in the web team corner. Click him.', 'Ask what he got from a colleague today.'], doneWhen: 'metDaniel', freezesClock: true },
  { id: 'h-purge', role: 'trainee', title: 'Respond: the other inboxes', task: 'The scam email is still in **7 inboxes**. Remove it on the **Mail** screen.', hints: ['One person opened it. Six more still can.', 'Security desk, Mail screen.', 'Tick all 7 inboxes, then hold to remove.'], doneWhen: 'handsPurged', freezesClock: true },
  { id: 'h-recover', role: 'trainee', title: 'Recover', task: 'Get {first} working again: **check the spare PC**, then move them onto it.', hints: ['Payroll closes at 17:00. Stopping the work has a cost too.', 'The spare is the empty desk by the plants. Click its tower.', 'Run the health check, then authorise the move.'], doneWhen: 'subjectWorking', freezesClock: true },
];

export const coopTutorial: TutorialStep[] = [
  { id: 'meet', role: 'both', title: 'Spot: two views of one incident', task: 'Employee: go to {first} and get the story. Trainee: read the report in the Queue.', hints: ['Employee talks to people; Trainee reads records.', 'Trainee: click the centre security monitor.', 'Employee: click {first} (or check your own memory if it is you).'], doneWhen: 'meetCoop', freezesClock: true },
  { id: 'link', role: 'both', title: 'Understand: device to account', task: 'Employee: read the asset tag on {first}\'s PC aloud. Trainee: filter Audit by that device.', hints: ['Only the Employee is standing at the PC. Only the Trainee can filter Audit.', 'The tag is on the tower under {first}\'s desk.', 'Say "It\'s UA-…". The Trainee picks it in Audit.'], doneWhen: 'correlated', freezesClock: true },
  { id: 'pin', role: 'both', title: 'Share what you know', task: 'Each of you pin one record, and say what it proves and what it does not.', hints: ['Pins show a summary, not the whole record.', 'Open the case file (C).', 'One pin each, then say it out loud.'], doneWhen: 'pinnedEach', freezesClock: true },
];

/** Key evidence for the investigation score, per variant. */
export const KEY_EVIDENCE: Record<VariantId, string[]> = {
  A: ['E-REPORT-01', 'E-MAIL-01', 'E-MAIL-02', 'E-EDR-01', 'E-SIGNIN-01', 'E-CALLBACK', 'E-AUDIT-01', 'E-TRACE-01'],
  B: ['E-REPORT-01', 'E-MAIL-01', 'E-EDR-01', 'E-SIGNIN-01', 'E-AUTH-01', 'E-AUDIT-01', 'E-TRACE-01', 'E-CORR-01'],
};

export const TRUTH_TEXT: Record<VariantId, { title: string; lines: string[]; uncertain: string[] }> = {
  A: {
    title: 'Variant A: a blocked attempt',
    lines: [
      '16:31 A payroll scam email from the lookalike merbau-payrol1.example reached 7 Finance inboxes.',
      "16:39 {first} opened it. Endpoint policy blocked the script before launch and quarantined it. That is why the file vanished.",
      '16:41 The flagged sign-in was {first} on their own registered iPhone, on campus Wi-Fi.',
      "Hui Min's message was the genuine 16:29 claims form.",
      'Nothing was compromised. The supported response reports and purges the scam email, verifies the sign-in by callback, and keeps payroll running.',
    ],
    uncertain: ['Whether the same sender will target Finance again.', 'Whether anyone outside the 7 recipients got a variant. No records show it.'],
  },
  B: {
    title: 'Variant B: endpoint and identity compromise',
    lines: [
      '16:31 The same payroll scam email reached 7 Finance inboxes.',
      '16:39 {first} opened it. A legacy policy exception let the script run. It showed a fake sign-in window and stole the browser session token.',
      '16:39:58 The token was replayed from 203.0.113.77. At 16:41 session S-7Q2 opened.',
      '16:44 S-7Q2 registered its own authenticator, "SM-A155F", to get back in later.',
      '16:43–16:46 S-7Q2 read 214 Finance items, sent the lookalike link to Hui Min and 11 others, and hid replies.',
      'Supported response: isolate {asset}, revoke sessions, remove the unknown method, reset the password, purge the scam email, trace the outbound message, then move {first} to a verified spare.',
    ],
    uncertain: ['Whether anything beyond the 214 read items left the mailbox.', 'Which of the 12 recipients of the 16:45 message clicked.'],
  },
};
