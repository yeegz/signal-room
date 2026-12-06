// "Your incident report": a short, real-looking report written from the player's own run.
// Summary, where it came from, how it happened (with how we know), what we did, what is left, sign-off.
import type { ClientView, Debrief } from '@shared/types';
import { fmt } from '@shared/time';
import { Rich } from '../common';
import type { ReactNode } from 'react';
import { HowItHappened, responseOf, storyOf, type StoryStep } from '../story';

const STATE_WORD: Record<StoryStep['state'], string> = { established: 'Confirmed', 'ruled-out': 'Did not happen', unknown: 'Not checked' };

/** One plain line on what a disruptive action cost, keyed by its stamp. */
function impactOf(stamp: string, who: string): string {
  if (stamp === 'FLOOR-3 DOWN') return 'Every desk on the floor and the backup lost the network.';
  if (stamp.startsWith('ISOLATED')) return `Nothing in the evidence required it, and ${who} could not work on payroll.`;
  if (stamp === 'SESSIONS REVOKED') return `Not needed here: ${who} had to sign in again.`;
  if (stamp === 'ACCOUNT DISABLED') return `${who} was locked out too, with payroll due at 17:00.`;
  if (stamp === 'PAYROLL MISSED') return 'Staff will be paid late.';
  return 'This cost the office time it did not need to lose.';
}

export interface Report {
  summary: string[];
  source: string;
  sourceProof?: StoryStep['proof'];
  steps: StoryStep[];
  actions: Array<{ at: number; stamp: string; text: string; disruption: boolean; impact?: string }>;
  left: string[];
  signoff: string;
}

export function buildReport(v: ClientView, d: Debrief, date: string): Report {
  const who = v.subjectInfo.first;
  const B = v.variant === 'B';
  const steps = storyOf(v);
  const known = (id: string) => steps.find((s) => s.id === id)?.state;
  const offWork = Object.values(v.employees).filter((e) => !e.canWork).length;

  const far = B
    ? [known('ran') === 'established' && 'the file ran', known('session') === 'established' && `the attacker signed in as ${who}`, known('outbound') === 'established' && 'the scam was sent on from the real account'].filter(Boolean) as string[]
    : [];
  const ran = known('ran');
  const s1 = `A fake payroll email reached **7 Finance inboxes** and **${who} opened its attachment**` + (
    ran === 'ruled-out' ? ', but the security software **blocked the file before it ran**.'
    : far.length ? `; ${far.join(', ')}.`
    : '. Whether the file ran was **not checked**.');
  const payroll = v.payroll === 'submitted' ? '**Payroll was submitted on time**' : v.payroll === 'missed' ? '**Payroll missed the cut-off**' : 'Payroll was still pending when the case closed';
  const s2 = `${payroll}, and ${offWork ? `${offWork} ${offWork === 1 ? 'person was' : 'people were'} still unable to work at close` : 'everyone was able to keep working'}.`;

  const acted = new Set(v.history.filter((h) => h.kind === 'action').map((h) => `${h.at}|${h.text}`));
  const actions = responseOf(v).filter((a) => acted.has(`${a.at}|${a.text}`)).map((a) => ({ ...a, impact: a.disruption ? impactOf(a.stamp, who) : undefined }));

  const left: string[] = [
    B ? 'Remove the **FIN-LEGACY exception**: it told the security software to watch the file instead of blocking it.'
      : 'Check no other PC has the **FIN-LEGACY exception**: on those, this file would have run.',
    'Block look-alike sender addresses such as **payrol1** at the mail gateway.',
    'Remind staff: **report fast, it is never blame**. The report is what started this case.',
  ];
  if (!v.lurePurged) left.push('Not done: **delete the scam email** from all 7 Finance inboxes. It is still one click away.');
  if (B && !v.account.sessionsRevoked) left.push(`Not done: **sign out every session** on ${who}'s account.`);
  if (B && !v.account.authMethodRemoved) left.push('Not done: **remove the attacker\'s phone** from the account\'s sign-in methods.');
  if (B && !v.account.passwordReset) left.push(`Not done: **reset ${who}'s password**.`);
  if (B && v.evidencePreservedAt === undefined) left.push(`Not done: **save the evidence** from ${who}'s PC before it is cleaned or rebuilt.`);
  if (B && v.inboxRuleVisible && !v.inboxRuleRemoved) left.push('Not done: **remove the hidden inbox rule**.');
  if (v.segment === 'isolated') left.push('Not done: **reconnect the FLOOR-3 uplink** so the floor and the backup are back online.');
  const gaps = steps.filter((s) => s.state === 'unknown');
  if (gaps.length) left.push(`Gap in this report: **${gaps.length} question${gaps.length === 1 ? ' was' : 's were'} not checked** (${gaps.map((g) => g.title.replace(/\?$/, '')).join('; ')}). Check them before calling the case closed.`);

  return {
    summary: [s1, s2],
    source: 'Sent from **merbau-payrol1.example**, a look-alike of the real payroll address (a digit one instead of an L). Delivered to **7 Finance inboxes** at **16:31**.',
    sourceProof: steps.find((s) => s.id === 'delivered')?.proof,
    steps: steps.filter((s) => s.id !== 'delivered'), actions, left,
    signoff: `Prepared by Arif (IT trainee) · ${date}, case closed at ${fmt(v.clock, false)} · ${d.truthTitle.replace(/^Variant [AB]:\s*/, '')}`,
  };
}

export function reportMarkdown(r: Report): string {
  const out = [
    '# Incident report: Payroll Friday',
    '',
    '## Summary', '', r.summary.join(' '), '',
    '## Where it came from', '', r.source + (r.sourceProof ? ` How we know: ${r.sourceProof.title}.` : ''), '',
    '## How it happened', '',
    ...r.steps.map((s) => `- **${s.title}** (${STATE_WORD[s.state]})${s.state !== 'unknown' ? `: ${s.text}` : ''}${s.proof ? ` How we know: ${s.proof.title}${s.proof.at !== undefined ? `, read at ${fmt(s.proof.at, false)}` : ''}.` : ''}`),
    '',
    '## What we did', '',
    ...(r.actions.length ? r.actions.map((a) => `- ${fmt(a.at, false)} [${a.stamp}] ${a.text}${a.impact ? ` Impact: ${a.impact}` : ''}`) : ['- No response actions were recorded.']),
    '',
    '## What is left', '', ...r.left.map((l) => `- ${l}`), '',
    '---', '', r.signoff, '',
    '_Fictional training exercise. Not a real incident and not a certification._', '',
  ];
  return out.join('\n');
}

function downloadText(name: string, text: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/** The report as four short pages: summary and source, how it happened, what we did, what is left and sign-off. */
export function reportPages(r: Report, v: ClientView, variant: string): ReactNode[] {
  return [
    <div className="rp" key="sum">
      <h2 className="coach-q">Incident report: Payroll Friday</h2>
      <section className="rp-sec" style={{ ['--i' as string]: 0 }}>
        <h3>Summary</h3>
        {r.summary.map((s) => <p key={s}><Rich text={s} /></p>)}
      </section>
      <section className="rp-sec" style={{ ['--i' as string]: 1 }}>
        <h3>Where it came from</h3>
        <p><Rich text={r.source} /></p>
        {r.sourceProof && <p className="rp-proof">How we know: <b>{r.sourceProof.title}</b>{r.sourceProof.at !== undefined && <>, read at <span className="mono">{fmt(r.sourceProof.at, false)}</span></>}</p>}
      </section>
    </div>,
    <div className="rp" key="how">
      <h2 className="coach-q">How it happened</h2>
      <div className="rp-sec rp-how"><HowItHappened v={v} showLook={false} brief unknownLabel="Not checked" /></div>
      {r.steps.some((s) => s.state === 'unknown') && <p className="rp-gap">Anything still not known was not checked before the case was closed. It is a gap in this report.</p>}
    </div>,
    <div className="rp" key="did">
      <h2 className="coach-q">What we did</h2>
      {r.actions.length ? (
        <ol className="rp-actions">
          {r.actions.map((a, i) => (
            <li key={i} className={a.disruption ? 'cost' : ''} style={{ ['--i' as string]: i }}>
              <span className="mono rp-time">{fmt(a.at, false)}</span>
              <div>
                <p>{a.text}</p>
                {a.impact && <p className="rp-impact">Impact: {a.impact}</p>}
              </div>
            </li>
          ))}
        </ol>
      ) : <p className="rp-gap">No response actions were recorded.</p>}
    </div>,
    <div className="rp" key="left">
      <h2 className="coach-q">What is left, and what we recommend</h2>
      <ul className="rp-left">{r.left.slice(0, 4).map((l) => <li key={l}><Rich text={l} /></li>)}</ul>
      {r.left.length > 4 && (
        <details className="rs-fold"><summary>{r.left.length - 4} more</summary>
          <ul className="rp-left">{r.left.slice(4).map((l) => <li key={l}><Rich text={l} /></li>)}</ul>
        </details>
      )}
      <footer className="rp-sign">
        <p>{r.signoff}</p>
        <button className="rp-dl" onClick={() => downloadText(`signal-room-incident-report-${variant}.md`, reportMarkdown(r))}>Download report</button>
      </footer>
    </div>,
  ];
}
