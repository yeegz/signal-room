import { useState } from 'react';
import { HANDOVER_NOTE, POLICY } from '@shared/scenario/payrollFriday';
import { THREATS } from '@shared/content/threatLibrary';
import { ROLE_CARDS } from '@shared/scenario/stories';
import { Rich, Sheet } from './common';
import { useGame } from '../store';
import '../panels.css';
import '../paper-screens.css';

type GTab = 'handover' | 'policy' | 'threats' | 'roles';

export function GuidePanel({ initial, onClose }: { initial?: string; onClose: () => void }) {
  const [tab, setTab] = useState<GTab>((initial as GTab) || 'policy');
  return (
    <Sheet paper title="Field guide" sub="The office rules, Marcus's handover note, and the threats to know." onClose={onClose}>
      <div className="ps-tabs" role="tablist" aria-label="Field guide pages">
        {([['policy', 'Reporting policy'], ['handover', 'Handover note'], ['threats', 'Threats'], ['roles', 'Who can do what']] as Array<[GTab, string]>).map(([id, l]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{l}</button>
        ))}
      </div>
      <div className="sheet-body ps-guide" key={tab}>
        {tab === 'handover' && <Handover />}
        {tab === 'policy' && <Policy />}
        {tab === 'threats' && <Threats />}
        {tab === 'roles' && <Roles />}
      </div>
    </Sheet>
  );
}

function Handover() {
  return (
    <figure className="ps-note">
      {HANDOVER_NOTE.map((l) => <p key={l} className={l.startsWith('   ') ? 'in' : ''}><Rich text={l.trim()} /></p>)}
      <figcaption>Marcus also asked: "While you're checking each view, note anything that looks unsafe. Fresh eyes spot what we stopped seeing."</figcaption>
    </figure>
  );
}

function Policy() {
  return (
    <>
      <dl className="ps-rules">
        <div><dt>Report</dt><dd>{POLICY.reportRoute}</dd></div>
        <div><dt>Verify</dt><dd>{POLICY.verify}</dd></div>
        <div><dt>After a mistake</dt><dd>{POLICY.afterMistake}</dd></div>
        <div><dt>Software</dt><dd>{POLICY.software}</dd></div>
        <div><dt>Employees</dt><dd>{POLICY.permissions.employee}</dd></div>
        <div><dt>IT security</dt><dd>{POLICY.permissions.trainee}</dd></div>
      </dl>
      <p className="muted small">{POLICY.org} is fictional. A real deployment replaces this page with the organisation's own policy; it is configuration, not code.</p>
    </>
  );
}

const bullets = (xs: string[]) => <ul>{xs.map((s) => <li key={s}>{s}</li>)}</ul>;

function Threats() {
  const [sel, setSel] = useState(THREATS[0].id);
  const t = THREATS.find((x) => x.id === sel)!;
  return (
    <div className="ps-threats">
      <div className="ps-pick" role="radiogroup" aria-label="Threat">
        {THREATS.map((x) => (
          <button key={x.id} role="radio" aria-checked={sel === x.id} className={sel === x.id ? 'on' : ''} onClick={() => setSel(x.id)}>
            <b>{x.plainName}</b>
            <span>{x.mission.status === 'playable' ? 'In this shift' : 'Planned'}</span>
          </button>
        ))}
      </div>
      <article className="ps-threat" key={t.id}>
        <h3>{t.plainName}</h3>
        <p className="ps-lead">{t.oneLiner}</p>
        <div className="ps-three">
          <section><h4>Spot</h4>{bullets(t.spot)}</section>
          <section><h4>Understand</h4>{bullets(t.understand)}</section>
          <section><h4>Respond</h4>{bullets(t.respond.employee)}</section>
        </div>
        <details className="sr-more">
          <summary>What IT does</summary>
          <div className="ps-plain">{bullets(t.respond.it)}</div>
        </details>
        <details className="sr-more">
          <summary>Signal or noise?</summary>
          <p>{t.signalVsNoise}</p>
        </details>
        <details className="sr-more">
          <summary>In the real world</summary>
          <p className="muted small">{t.name}{t.attack ? ` · MITRE ATT&CK ${t.attack}` : ''}</p>
          {t.realWorld.map((r) => (
            <div key={r.url} className="ps-src"><a href={r.url} target="_blank" rel="noreferrer">{r.title}</a> <span className="muted">· {r.publisher} · {r.date} · {r.status.replace(/-/g, ' ')}</span><div className="muted">{r.confirms}</div></div>
          ))}
        </details>
      </article>
    </div>
  );
}

function Roles() {
  return (
    <div className="ps-roles">
      {(['employee', 'trainee'] as const).map((r) => (
        <section key={r}>
          <h3>{ROLE_CARDS[r].title}</h3>
          <h4>Can</h4>{bullets(ROLE_CARDS[r].can)}
          <h4>Cannot</h4>{bullets(ROLE_CARDS[r].cannot)}
        </section>
      ))}
    </div>
  );
}

export const openGuide = (tab: GTab) => useGame.getState().openPanel('', 'guide', tab);
