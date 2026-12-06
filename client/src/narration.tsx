// Who speaks when. The narrator comments on choices (dry, never mocking a report); Marcus leaves a
// voicemail mentor track; colleagues speak when events land. Every line has a text fallback, so the
// dialogue box works before or without the recorded audio.
import { useEffect, useRef } from 'react';
import { useGame } from './store';
import { say } from './voice';

type L = { speaker: string; text: string };
const N = (text: string): L => ({ speaker: 'narrator', text });

/** id → fallback. Ids match assets/voice/manifest.json; a recording, if present, replaces the fallback. */
export const LINES: Record<string, L> = {
  'n.intro': N('Friday, quarter past four. Rin has been at Merbau University for exactly one day. Nobody has told her what a payroll scam looks like. Today, somebody will show her.'),
  'n.quick': N('Friday afternoon. Rin started at Merbau University yesterday. An email from "Payroll" has just landed, and it wants something today. Let us see what she makes of it.'),
  'm.voicemail.1': { speaker: 'marcus', text: "Hey, hello, Rin? It's Marcus from IT. Uh, I'm off site, so, voicemail. First day, welcome. One rule: if an email wants you to hurry, slow down. If something feels off, press Report. You won't get in trouble for reporting. Ever. Okay. Good luck." },
  'n.sender': N('She checked the full address. A small act. Most people never do, which is precisely why it works.'),
  'n.directory': N('A phone number from the directory, not from the email. The scam just lost its favourite tool.'),
  'n.called-email': N('She called the number in the email. The friendly voice on the other end works for the people who wrote it.'),
  'n.opened': N('The attachment opened. This is not the end of the story. What Rin does in the next minute matters far more than the click.'),
  'n.reported': N('Reported. Ninety seconds of mild embarrassment, traded for an IT team that actually knows. Excellent trade.'),
  'n.ignored': N("She deleted it and moved on. Tidy. Also invisible: IT will never know it arrived, or who else got one."),
  'n.handover': N('And now, the other desk. Same afternoon, same email, seen from the people who have to clean it up.'),
  'n.segment': N('The whole floor goes dark. Payroll, the backup, Daniel\'s release. All safe, technically. Also all stopped.'),
  'n.port': N('One port. One machine. Everyone else keeps working. That is what "proportionate" sounds like.'),
  'n.preserve': N('Evidence first, then the cable. The forensics team, wherever they are, just smiled.'),
  'n.revoke': N('Sessions revoked. Whoever was holding that sign-in is now holding nothing.'),
  'n.closed': N('Case filed. Let\'s see what the evidence actually supports.'),
  'n.walk': N('Fifteen fifty-five. The office is quiet, the coffee is fresh, and somewhere in this room a password is written on a sticky note. Several things here are risks. Several only look like it.'),
  'lim.pressure': { speaker: 'lim', text: 'This is Lim, Finance. I hear you are about to take payroll offline. Payroll runs at five. Whatever you are doing, do it without stopping my team.' },
  's.fakeit': { speaker: 'scammer', text: "Hi, this is IT support. We've seen something on your account, so I just need you to read me the code that pops up on your phone. Quick one, yeah?" },
};

// Action → line. Only lines that are true in every variant are wired; recorded ids come from
// assets/voice/manifest.json (the recording's own text replaces the fallback in LINES).
type V = NonNullable<ReturnType<typeof useGame.getState>['view']>;
const ACTION_LINE: Record<string, (v: V) => string | undefined> = {
  VIEW_SENDER: () => 'n.lure.sender',
  CALL_DIRECTORY: () => 'n.verify.directory',
  CALL_NUMBER_IN_EMAIL: () => 'n.verify.hotline',
  REPLY_TO_SENDER: () => 'n.verify.reply',
  // Variant A blocks the file outright; B shows the fake re-verify window.
  OPEN_ATTACHMENT: (v) => (v.variant === 'B' ? 'n.open.reverify' : 'n.open.blocked'),
  REVERIFY_SUBMIT: () => 'n.typed.password',
  REVERIFY_CLOSE: () => 'n.closed.reverify',
  SUBMIT_REPORT: (v) => (v.stage1.opened || v.stage1.typedPassword ? 'n.report.afterclick' : 'n.report.clean'),
  PRESERVE_EVIDENCE: () => 'n.preserve',
  ISOLATE_SEGMENT: () => 'n.uplink',
  // In the blocked variant there was nothing to isolate.
  ISOLATE_PORT: (v) => (v.variant === 'B' ? 'n.port' : 'n.isolate.unneeded'),
  REVOKE_SESSIONS: (v) => (v.account.authMethodRemoved ? 'n.method.removed' : 'n.revoke.only'),
  REMOVE_AUTH_METHOD: (v) => (v.account.sessionsRevoked ? 'n.method.removed' : undefined),
  MOVE_TO_SPARE: (v) => (v.spare.verified ? undefined : 'n.spare.unverified'),
  CLOSE_CASE: () => 'n.closed',
};
const EVENT_LINE: Record<string, string> = {
  'EV-DIRECTOR-PRESSURE': 'lim.pressure', 'EV-FAKE-IT-CALL': 's.fakeit', 'EV-ATTACKER-RETURNS': 'n.attacker.returns',
  'EV-DANIEL-REQ': 'd.request', 'EV-DANIEL-NUDGE': 'd.nudge', 'EV-DANIEL-OFFLINE': 'd.offline', 'EV-AMINA-OFFLINE': 'a.offline',
};
/** Lines said by the person on the other end, before the narrator's comment. */
const ACTION_FIRST: Record<string, (v: V) => string | undefined> = {
  CALL_DIRECTORY: () => 'po.verify',
  CALL_NUMBER_IN_EMAIL: () => 's.hotline',
  PHONE_PICKUP: (v) => (v.stage === 'stage1' ? 'p.welcome' : undefined),
  TALK: (v) => (v.stage === 'stage1' ? 'a.welcome' : undefined),
};

export const speak = (id: string, o?: { interrupt?: boolean }) => { const l = LINES[id]; say(id, l, { once: true, ...o }); };

export function Narration() {
  const view = useGame((s) => s.view);
  const story = useGame((s) => s.story);
  const walk = useGame((s) => s.walk);
  const mode = useGame((s) => s.mode);
  const lastSeq = useRef<number>(-1);
  const seenEvents = useRef(new Set<string>());
  const started = useRef(false);

  // opening lines once the story cards are dismissed
  useEffect(() => {
    if (story || !view || started.current) return;
    started.current = true;
    if (walk) { speak('n.riskwalk.intro'); return; }
    if (view.stage === 'stage1' && mode !== 'coop' && view.stage1.claimsSent) { speak('n.lure.arrive'); return; }
    if (view.stage === 'stage1' && mode !== 'coop') speak('n.intro.solo');
    if (view.stage === 'stage1' && mode === 'coop') speak('n.intro.coop');
    if (view.stage === 'stage2' && mode !== 'coop' && view.tutorial.steps !== 'hands') speak('m.voicemail.1');
  }, [story, view, walk, mode]);

  // react to choices and live events
  useEffect(() => {
    if (!view || walk) return;
    if (lastSeq.current < 0) { lastSeq.current = view.history.at(-1)?.seq ?? 0; for (const e of view.events) seenEvents.current.add(e.triggerId); return; }
    for (const h of view.history) {
      if (h.seq <= lastSeq.current) continue;
      if (h.kind === 'action' && h.actionType) {
        if (h.actionType === 'BEGIN_STAGE2') {
          if (!view.stage1.reported) speak('n.ignored');
          speak(mode === 'coop' ? 'n.handover.coop' : 'n.handover.solo');
          if (mode !== 'coop' && view.tutorial.steps !== 'hands') speak('m.voicemail.1');
        }
        const first = ACTION_FIRST[h.actionType]?.(view);
        if (first) speak(first);
        const id = ACTION_LINE[h.actionType]?.(view);
        if (id) speak(id);
      }
    }
    lastSeq.current = view.history.at(-1)?.seq ?? lastSeq.current;
    for (const e of view.events) {
      if (seenEvents.current.has(e.triggerId)) continue;
      seenEvents.current.add(e.triggerId);
      const id = e.triggerId === 'EV-HUIMIN-CALL' ? `h.call.${view.subject}` : EVENT_LINE[e.triggerId];
      if (id) speak(id, { interrupt: false });
    }
  }, [view, walk, mode]);
  // Payroll outcome, and Marcus's later voicemails when they become useful.
  const payroll = view?.payroll;
  const stepId = view?.tutorial.active ? view.tutorial.current?.id : undefined;
  const methodSeen = view?.account.unknownMethodVisible;
  useEffect(() => {
    if (walk || !view || view.stage !== 'stage2') return;
    if (payroll === 'submitted') { speak('a.submitted'); speak('n.payroll.submitted'); }
    if (payroll === 'missed') speak('n.payroll.missed');
  }, [payroll]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!walk && mode !== 'coop' && stepId === 'trace') speak('m.voicemail.2'); }, [stepId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!walk && mode !== 'coop' && methodSeen) speak('m.voicemail.3'); }, [methodSeen]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
