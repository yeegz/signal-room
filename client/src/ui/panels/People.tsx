import { useEffect } from 'react';
import { POLICY, TRAINEE } from '@shared/scenario/payrollFriday';
import { closePanel, dispatch, EvidenceFrom, Rich, Sheet, useSeat, useView } from '../common';
import { useGame } from '../../store';
import { NextBar, NextTag } from './Mail';
import { Interview } from '../Interview';
import { CallbackPhone } from '../hands/Response';

/** Desk phones. Rin's (employee) and the security desk's (IT). */
export function PhonePanel() {
  const v = useView();
  const seat = useSeat();
  const which = useGame((s) => s.panelArg);
  const ph = v.phone;
  const s1 = v.stage === 'stage1';
  const coop = v.mode === 'coop';
  const transcript = ph.offHook && ph.transcript;
  const step = v.tutorial.active ? v.tutorial.current?.id : undefined;
  const status = ph.offHook ? 'On a call' : ph.ringing !== 'none' ? 'Incoming call' : 'Ready';
  return (
    <Sheet paper title={which === 'sec' ? 'Security desk phone' : 'Desk phone'} sub={`${which === 'sec' ? 'ext. 4400' : 'ext. 4431'} · ${ph.offHook ? 'receiver lifted' : ph.ringing !== 'none' ? 'ringing' : 'on the hook'}`} onClose={() => { if (ph.offHook && ph.ringing !== 'callback') dispatch('PHONE_HANGUP'); closePanel(); }} size="narrow">
      <div className="sheet-body">
        <NextBar {...(which === 'rin' && ph.ringing === 'callback' ? { text: 'IT is checking a sign-in with you. Answer from what you really remember.' }
          : which === 'rin' && !ph.offHook && ph.ringing !== 'none' ? { text: 'Your phone is ringing. Press "Pick up".' }
          : ph.offHook ? { text: 'Read the call, then hang up.' }
          : which === 'sec' && seat === 'trainee' && coop && s1 && !v.stage1.welcomeCalled ? { text: 'Place the welcome call to Rin and read the script out loud.' }
          : which === 'sec' && seat === 'trainee' && !s1 && !v.callback ? { text: `Call ${v.subjectInfo.first} back on the directory number to check the flagged sign-in.` }
          : { text: 'No call needed right now.', idle: true })} />
        <div className="sr-lcd" aria-live="polite">
          <span className="mono">{which === 'sec' ? 'EXT 4400 · IT SECURITY' : 'EXT 4431 · R. HASSAN'}</span>
          <span>{status}</span>
        </div>
        {transcript && (
          <div className="card sr-call">
            {transcript.map((l, i) => <p key={i}>{l}</p>)}
          </div>
        )}
        {/* callback answered by the employee in co-op */}
        {which === 'rin' && ph.ringing === 'callback' && (
          <div className="pp-choices">
            <button className="btn" onClick={() => dispatch('ANSWER_CALLBACK', undefined, 'me')}>"Yes, that was me on my iPhone"</button>
            <button className="btn" onClick={() => dispatch('ANSWER_CALLBACK', undefined, 'not-me')}>"No, that wasn't me"</button>
            <button className="btn" onClick={() => dispatch('ANSWER_CALLBACK', undefined, 'unsure')}>"I'm not sure"</button>
          </div>
        )}
        {which === 'rin' && !ph.offHook && ph.ringing !== 'none' && ph.ringing !== 'callback' && (
          <div><button className="btn primary" onClick={() => dispatch('PHONE_PICKUP')}><NextTag />Pick up</button></div>
        )}
        {which === 'rin' && s1 && (
          <div className="card tight">
            <b>Staff directory</b>
            <span className="small muted">Safe to call. Numbers inside an email may not be.</span>
            {POLICY.directory.map((d) => (
              <div className="row" key={d.id} style={{ justifyContent: 'space-between' }}>
                <span>{d.name} <span className="muted">· ext. {d.ext}</span></span>
                <button className="btn small" disabled={!v.stage1.lureSeenAt && d.id === 'payroll-office'} onClick={() => dispatch('CALL_DIRECTORY', d.id)}>Call</button>
              </div>
            ))}
          </div>
        )}
        {which === 'sec' && seat === 'trainee' && (
          <div className="col">
            {coop && s1 && (
              <button className="btn primary" disabled={v.stage1.welcomeCalled} onClick={() => dispatch('WELCOME_CALL')}>
                {step === 'welcome-call' && !v.stage1.welcomeCalled && <NextTag />}
                {v.stage1.welcomeCalled ? 'Welcome call placed' : 'Welcome call to Rin · ext. 4431'}
                <span className="sub">Read the script from the handover note out loud</span>
              </button>
            )}
            {coop && s1 && v.stage1.welcomeCalled && (
              <div className="card coach small">Script: "Welcome to Merbau. If anything looks odd, press Report in Mail or call 4400. If you click something by mistake, report it straight away. Nobody gets in trouble for reporting."</div>
            )}
            {!s1 && <CallbackPhone />}
            {!s1 && v.evidence.some((e) => e.source === 'sec.phone') && <details className="sr-more"><summary>Details</summary><EvidenceFrom sources={['sec.phone']} /></details>}
          </div>
        )}
        {ph.offHook && ph.ringing !== 'callback' && <div><button className="btn" onClick={() => dispatch('PHONE_HANGUP')}>Hang up</button></div>}
      </div>
    </Sheet>
  );
}

const cap = (p: string) => p[0].toUpperCase() + p.slice(1);
const unquote = (l: string) => l.replace(/^"|"$/g, '');
/** Mark the fact that matters in someone's own account: what they opened, saw or typed. */
const keyFact = (l: string) => unquote(l).replace(/(I opened (?:it|Dec_Payroll_Update\.zip)|so I did|typed my password|closed it without typing|blocked)/, '**$1**');

/** What someone said, in their own words, big and first. `**words**` mark the fact that matters. */
function Quote({ name, lines }: { name: string; lines: string[] }) {
  return (
    <figure className="sr-quote">
      <blockquote>{lines.map((l) => <p key={l}><Rich text={l} /></p>)}</blockquote>
      <figcaption>{name}</figcaption>
    </figure>
  );
}

export function TalkPanel() {
  const v = useView();
  const seat = useSeat();
  const who = useGame((s) => s.panelArg) ?? 'amina';
  // Lesson 2 investigation: a face-to-face interview (the conversation records itself on the first question)
  const interview = v.stage !== 'stage1' && seat === 'trainee' && ['rin', 'amina', 'daniel'].includes(who) && !(v.mode === 'coop' && who === 'rin');
  return interview ? <Interview person={who as 'rin' | 'amina' | 'daniel'} /> : <TalkCard />;
}

function TalkCard() {
  const v = useView();
  const seat = useSeat();
  const who = useGame((s) => s.panelArg) ?? 'amina';
  const s1 = v.stage === 'stage1';
  const name = who === 'amina' ? 'Amina Rahman' : who === 'daniel' ? 'Daniel Wong' : 'Rin Hassan';
  const job = who === 'amina' ? 'Payroll lead' : who === 'daniel' ? 'Web developer' : 'Payroll assistant, first day';
  const isSubject = !s1 && who === v.subject;
  const danielAsks = !s1 && who === 'daniel' && seat === 'trainee' && v.events.some((e) => e.id === 'EV-DANIEL-REQ') && v.release === 'waiting';
  // Opening the conversation is the interview: record it once (the subject's own talk is recorded by the click).
  useEffect(() => { if (!s1 && seat === 'trainee' && who !== v.subject && !v.interviewed.includes(who)) dispatch('TALK', who); }, [who]); // eslint-disable-line react-hooks/exhaustive-deps
  const identifying = !s1 && seat === 'trainee' && v.tutorial.active && v.tutorial.current?.id === 'identify';
  const left = ['rin', 'amina', 'daniel'].filter((p) => !v.interviewed.includes(p) && p !== who);
  const talked = ['rin', 'amina', 'daniel'].filter((p) => v.interviewed.includes(p) || p === who);
  const still = ['rin', 'amina', 'daniel'].filter((p) => !talked.includes(p));
  const subjectTalk = v.evidence.find((e) => e.source === 'subject.talk');
  return (
    <Sheet paper title={name} sub={job} onClose={closePanel} size="narrow">
      <div className="sheet-body">
        <NextBar {...(identifying ? (left.length ? { text: `Note what ${name.split(' ')[0]} says. Still to interview: ${left.map(cap).join(' and ')}.`, idle: true } : { text: 'Everyone is interviewed. Go to the security desk and name who opened it.', idle: true })
          : danielAsks ? { text: 'Daniel wants release sign-off before the 17:00 freeze. Pick a reply: **any answer beats silence**.' }
          : isSubject ? { text: seat === 'employee' ? `Listen, then tell your IT partner what ${v.subjectInfo.first} said.` : `Listen to what ${v.subjectInfo.first} remembers.` }
          : { text: 'Listen to what they say, then close.', idle: true })} />
        {identifying && (
          <p className="sr-talked">
            Talked to: <b>{talked.length ? talked.map(cap).join(', ') : 'nobody yet'}</b>
            {still.length > 0 && <> · still to talk to: <b>{still.map(cap).join(', ')}</b></>}
          </p>
        )}
        {s1 && who === 'amina' && (
          <Quote name="Amina" lines={[
            "Rin! Welcome. You're next to me, so shout if anything's unclear.",
            "Two things on your first day. One: if an email looks odd, press **Report** in Mail, or ring IT on **4400**. Two: if you click something you shouldn't have, report it straight away. Honestly, nobody gets in trouble for that.",
            `I have to get December payroll in by five. ${v.mode === 'coop' ? `IT's new on-call, ${TRAINEE.first}, will give you a quick ring.` : 'IT will give you a quick ring in a minute.'}`,
          ]} />
        )}
        {s1 && who !== 'amina' && <Quote name={name.split(' ')[0]} lines={['Busy Friday! Catch you later.']} />}
        {isSubject && (
          <>
            {subjectTalk
              ? <Quote name={v.subjectInfo.first} lines={subjectTalk.body.lines.map(keyFact)} />
              : <p className="muted">{seat === 'trainee' && v.mode === 'coop' && v.subject === 'rin' ? 'Rin is your teammate. Ask them out loud.' : '…'}</p>}

            {subjectTalk && <details className="sr-more"><summary>Details</summary><EvidenceFrom sources={['subject.talk']} /></details>}
          </>
        )}
        {!s1 && who === 'amina' && !isSubject && (
          <Quote name="Amina" lines={[
            "The payroll schedule email? I saw it at half four. The address looked off, so I left it alone. **I didn't open anything.**",
            `${v.subjectInfo.first} said something about a payroll file that just vanished after they opened it. Ask them.`,
            v.payroll === 'submitted' ? 'Payroll is in. Thank you for keeping my PC up.' : v.employees.amina?.canWork ? `Payroll's at ${Math.round(v.employees.amina.progress)}%. I need this PC until five.` : 'My PC has no network! Payroll closes at five.',
          ]} />
        )}
        {!s1 && who === 'rin' && !isSubject && (
          <Quote name="Rin" lines={[
            "I reported that payroll email from Mail. The sender was **merbau-payrol1**, with a one. **I didn't open the zip.**",
            `Around 16:39 I heard ${v.subjectInfo.first} say their payroll file had disappeared. They looked worried.`,
          ]} />
        )}
        {!s1 && who === 'daniel' && (
          <>
            <Quote name="Daniel" lines={seat === 'trainee'
              ? ["Payroll email? **Not in my inbox.** I'm web dev, not Finance.", "Ask Finance. I've got a release freeze at five."]
              : ['Hey. Release is nearly ready.']} />
            {seat === 'trainee' && v.events.some((e) => e.id === 'EV-DANIEL-REQ') && (
              <div className="pp-choices" role="group" aria-label="Reply to Daniel">
                <button className="btn" disabled={v.release === 'acknowledged'} onClick={() => dispatch('RESPOND_REQUEST', undefined, 'acknowledged')}>"Seen it. I'll review straight after this."</button>
                <button className="btn" disabled={v.release === 'deferred'} onClick={() => dispatch('RESPOND_REQUEST', undefined, 'deferred')}>"It waits until the incident is contained."</button>
                <button className="btn" disabled={v.release === 'delegated'} onClick={() => dispatch('RESPOND_REQUEST', undefined, 'delegated')}>"I'll pass it to the web lead on call."</button>
              </div>
            )}
            {v.evidence.some((e) => e.source === 'daniel.talk') && <details className="sr-more"><summary>Details</summary><EvidenceFrom sources={['daniel.talk']} /></details>}
          </>
        )}
      </div>
    </Sheet>
  );
}
