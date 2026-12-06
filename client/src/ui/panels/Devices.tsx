import { DESKS } from '../../world/layout';
import { assets, TRAINEE } from '@shared/scenario/payrollFriday';
import { fmt } from '@shared/time';
import { closePanel, dispatch, EvidenceFrom, Rich, Sheet, useSeat, useView } from '../common';
import { useGame } from '../../store';
import { NextBar } from './Mail';
import { Replay } from './Replay';
import '../../live.css';
import { useState } from 'react';
import { sfx } from '../../audio';
import { BagLabel, EvidenceBag, fakeSha256, PatchPanel, SpareCheck, TowerInspect, type HandSound, type SealRecord } from '../hands';

/** Hands-on sounds mapped to the shared sound set. */
const SOUND: Record<HandSound, string> = { grab: 'ui-click', strain: 'tick', unplug: 'switch-1', snap: 'switch-2', turn: 'tick', found: 'confirm', drop: 'ui-select', stamp: 'switch-2', seal: 'lock-latch', tick: 'tick' };
const onSound = (s: HandSound) => sfx(SOUND[s], { volume: s === 'strain' || s === 'turn' || s === 'tick' ? 0.25 : 0.6 });

const OWNER: Record<string, string> = { 'SEC-0001': 'IT Security', 'UA-1147': 'Rin Hassan', 'UA-1417': 'Amina Rahman', 'UA-1174': 'Daniel Wong', 'UA-1190': 'Spare' };

/** The asset tag plate and the facts beside it. */
function AssetCard({ a, port, showAgent }: { a: (typeof assets)[number]; port: string | undefined; showAgent: boolean }) {
  return (
    <div className="sr-asset">
      <div className="sr-asset-plate">
        <span className="sr-dim small">Asset tag on the side panel</span>
        <span className="mono sr-asset-id">{a.id}</span>
        <span className="sr-asset-org">Merbau University · IT property</span>
      </div>
      <dl className="sr-asset-kv">
        <div><dt>Computer name</dt><dd className="mono">{a.hostname}</dd></div>
        <div><dt>Used by</dt><dd>{OWNER[a.id] ?? '—'}</dd></div>
        <div><dt>Switch port</dt><dd className="mono">{a.port}</dd></div>
        <div><dt>Network</dt><dd className={port === 'isolated' ? 'amber' : ''}>{port === 'isolated' ? 'Cut off (isolated)' : 'Connected'}</dd></div>
        {showAgent && <div><dt>Security software</dt><dd>Installed, reporting</dd></div>}
      </dl>
    </div>
  );
}

/** Turn the tower round to find its asset tag; the facts appear once it's read. */
function TagHunt({ a, port, showAgent, after }: { a: (typeof assets)[number]; port: string | undefined; showAgent: boolean; after?: string }) {
  const [read, setRead] = useState(false);
  return (
    <>
      <TowerInspect asset={a.id} host={a.hostname} onRead={() => setRead(true)} onSound={onSound} />
      {read && after && <p className="pp-note good"><Rich text={after} /></p>}
      {read && <details className="sr-more"><summary>Details</summary><AssetCard a={a} port={port} showAgent={showAgent} /></details>}
    </>
  );
}

/** The one fact that matters on this PC, first: did the file run or not. Read from the endpoint record. */
function fileRan(v: ReturnType<typeof useView>): boolean | undefined {
  const edr = v.evidence.find((e) => e.id === 'E-EDR-01');
  if (!edr) return undefined;
  return edr.body.lines.some((l) => /\bRAN\b/.test(l)) || v.chain.some((c) => c.id === 'ran' && c.state === 'established');
}

const BAG_ITEMS = ['Running programs', 'Network connections', 'Signed-in user'];
/** The last sealed bag per PC, so the label (times, hashes) survives closing and reopening the panel. */
const sealed = new Map<string, SealRecord>();

/** The custody record for a PC's sealed bag (rebuilt from the save time if the panel never saw the seal). */
function sealRecord(asset: string, host: string, at: number): SealRecord {
  const known = sealed.get(asset);
  if (known) return known;
  const time = fmt(at);
  const entries = BAG_ITEMS.map((name) => ({ name, time, hash: fakeSha256(`${host}:${name}:${time}`) }));
  return { entries, sealedAt: time, hash: fakeSha256(`${host}:sealed:${time}`), collector: TRAINEE.first, caseId: 'SR-0412' };
}

/** The case PC is worked one stage at a time: watch what happened, read the asset tag, bag the evidence. */
type Stage = 'watch' | 'tag' | 'bag';
const STAGES: Stage[] = ['watch', 'tag', 'bag'];
/** Where the player got to on each PC, so closing and reopening the pop-up does not start over. */
const stageAt = new Map<string, Stage>();
const tagSeen = new Set<string>();

/** The one instruction line of a stage. */
function Step({ text }: { text: string }) {
  return <div className="sr-nextbar" role="status"><p><Rich text={text} /></p></div>;
}

/** A workstation tower: asset tag for everyone, the three-stage triage for IT on the case PC. */
export function EndpointPanel() {
  const v = useView();
  const seat = useSeat();
  const deskId = useGame((s) => s.panelArg) ?? 'rin';
  const d = DESKS.find((x) => x.id === deskId)!;
  const a = assets.find((x) => x.id === d.asset)!;
  const isSubject = d.asset === v.subjectInfo.asset && v.stage !== 'stage1';
  const port = v.ports[d.asset];
  const triage = seat === 'trainee' && isSubject;
  const saved = v.evidencePreservedAt;
  const ran = fileRan(v);
  const coopEmployee = seat === 'employee' && v.mode === 'coop';
  const [stage, setStageRaw] = useState<Stage>(() => stageAt.get(d.asset) ?? 'watch');
  const [watched, setWatched] = useState(false);
  const [tagRead, setTagRead] = useState(() => tagSeen.has(d.asset));
  const [again, setAgain] = useState(false);
  const setStage = (s: Stage) => { stageAt.set(d.asset, s); setStageRaw(s); };
  const readTag = () => { tagSeen.add(d.asset); setTagRead(true); };
  // After the tag is read: the one line that says what this PC means for the case.
  const after = seat === 'employee' ? (coopEmployee ? 'Read it out to your IT partner exactly: UA-1147, UA-1417 and UA-1174 are easy to mix up.' : undefined)
    : v.stage === 'stage1' ? undefined
    : d.id === 'daniel' && v.evidence.some((e) => e.source === 'daniel.pc') ? undefined
    : 'Nothing on this PC is part of the case.';
  const net = port === 'isolated' ? 'Cut off from the network' : 'On the network';
  const staged = triage && saved === undefined;
  const record = v.evidence.some((e) => e.source === 'subject.pc') && (
    <details className="sr-more">
      <summary>The PC's own record</summary>
      <EvidenceFrom sources={['subject.pc']} />
    </details>
  );
  return (
    <Sheet paper title={a.label} sub={staged ? `Step ${STAGES.indexOf(stage) + 1} of 3` : net} onClose={closePanel} size="narrow">
      <div className="sheet-body" key={staged ? stage : 'rest'}>
        {staged && stage === 'watch' && (
          <>
            <Step text={!watched ? 'Watch what the file did on this PC.' : ran ? '**The file ran** on this PC.' : ran === false ? '**The file was stopped** before it ran.' : 'That is everything this PC recorded.'} />
            <Replay onNext={() => setStage('tag')} nextLabel="Next: read the asset tag" onWatched={() => setWatched(true)} />
            {record}
          </>
        )}
        {staged && stage === 'tag' && (
          <>
            <Step text={tagRead ? 'Remember this tag. You will match it to a cable in the **network closet**.' : 'Turn the tower round and read its **asset tag**.'} />
            <TowerInspect asset={a.id} host={a.hostname} onRead={readTag} onSound={onSound} />
            <div className="pp-foot">
              <button className="btn primary" disabled={!tagRead} onClick={() => setStage('bag')}>Next: bag the evidence</button>
              <button className="pp-link" onClick={() => setStage('watch')}>Back</button>
            </div>
          </>
        )}
        {staged && stage === 'bag' && (
          <>
            <Step text="Put all three in the bag, then **seal** it." />
            <EvidenceBag items={BAG_ITEMS} collector={TRAINEE.first} caseId="SR-0412" seed={a.hostname}
              now={() => fmt(useGame.getState().view?.clock ?? 0)}
              onSealed={(rec) => { sealed.set(d.asset, rec); void dispatch('PRESERVE_EVIDENCE', d.asset); }} onSound={onSound} />
            <div className="pp-foot"><button className="pp-link" onClick={() => setStage('tag')}>Back</button></div>
          </>
        )}
        {triage && saved !== undefined && (again
          ? (
            <>
              <Step text="Turn the tower round and read its **asset tag**." />
              <TowerInspect asset={a.id} host={a.hostname} onRead={readTag} onSound={onSound} />
              <div className="pp-foot"><button className="btn primary" onClick={() => setAgain(false)}>Done</button></div>
            </>
          )
          : (
            <>
              <NextBar {...(ran && port === 'online'
                ? { text: 'Now cut this PC off at the **network closet**.' }
                : { text: 'Evidence is safe. Nothing more to do on this PC.', idle: true })} />
              {(() => { const r = sealRecord(a.id, a.hostname, saved); return <BagLabel items={BAG_ITEMS} entries={r.entries} collector={r.collector} caseId={r.caseId} seal={{ at: r.sealedAt, hash: r.hash }} />; })()}
              <div className="pp-foot"><button className="pp-link" onClick={() => setAgain(true)}>Read the asset tag again</button></div>
              {record}
            </>
          ))}
        {!triage && (
          <>
            <NextBar text={coopEmployee ? 'Turn the PC round, find its **asset tag** and read it to your IT partner.' : 'Turn the PC round to find its **asset tag**.'} />
            <TagHunt a={a} port={port} showAgent={seat === 'trainee' && v.stage !== 'stage1'} after={after} />
          </>
        )}
        {seat === 'trainee' && !isSubject && d.id === 'daniel' && v.evidence.some((e) => e.source === 'daniel.pc') && <EvidenceFrom sources={['daniel.pc']} />}
      </div>
    </Sheet>
  );
}

/** The access switch. Holding is deliberate: isolation interrupts someone's work. */
export function ClosetPanel() {
  const v = useView();
  const rows = assets.filter((a) => a.id !== 'SEC-0001');
  const name = (id: string) => (OWNER[id] === 'Spare' ? 'Spare PC' : `${OWNER[id]}'s PC`);
  const step = v.tutorial.active ? v.tutorial.current?.id : undefined;
  const caseAsset = v.stage !== 'stage1' ? v.subjectInfo.asset : undefined;
  const down = v.segment === 'isolated';
  const caseCut = caseAsset ? v.ports[caseAsset] === 'isolated' : false;
  // Lesson 1 asks the player to match the tag they read on the tower: no names on the cables until one is out.
  const blind = step === 'h-cut';
  const out = rows.filter((a) => v.ports[a.id] === 'isolated');
  return (
    <Sheet paper title="Network closet" sub="Floor 3 switch" onClose={closePanel} size="narrow">
      <div className="sheet-body">
        {caseCut && <p className="pp-note good" role="status"><Rich text={`**Port ${v.subjectInfo.port} is out.** ${v.subjectInfo.first}'s PC is off the network but still powered on.`} /></p>}
        {down && <p className="pp-note bad" role="status"><Rich text="**The uplink is out.** Every desk on Floor 3 is offline, and the backup has stopped." /></p>}
        <NextBar {...(caseAsset && !caseCut
          ? { text: step === 'h-cut' ? 'Find the cable whose **tag matches the tower**. Pull only that one. Leave the uplink in.' : step === 'respond' ? `Pull port **${v.subjectInfo.port}** (${caseAsset}) only if the PC's record says the file ran. Leave the uplink in.` : 'Pull only the cable of the PC in the case. Leave the uplink in.' }
          : { text: 'Nothing to unplug right now.', idle: true })} />
        <PatchPanel
          key={`${JSON.stringify(v.ports)}:${v.segment}`}
          ports={rows.map((a) => ({ id: a.port, label: blind ? '' : name(a.id), tag: a.id }))}
          uplink
          defaultUnplugged={[...assets.filter((a) => v.ports[a.id] === 'isolated').map((a) => a.port), ...(down ? ['UPLINK'] : [])]}
          onUnplug={(pid) => { if (pid === 'UPLINK') void dispatch('ISOLATE_SEGMENT'); else { const a = assets.find((x) => x.port === pid); if (a) void dispatch('ISOLATE_PORT', a.id); } }}
          onSound={onSound} />
        {(out.length > 0 || down) && (
          <ul className="pp-ports">
            {out.map((a) => (
              <li key={a.id}>
                <span className="mono pp-port">{a.port}</span>
                <span><b>{name(a.id)}</b> <span className="mono sr-dim">{a.id}</span></span>
                <button className="btn small" onClick={() => dispatch('RECONNECT_PORT', a.id)}>Plug back in</button>
              </li>
            ))}
            {down && (
              <li>
                <span className="mono pp-port">UP</span>
                <span><b>Floor 3 uplink</b></span>
                <button className="btn small" onClick={() => dispatch('RESTORE_SEGMENT')}>Plug back in</button>
              </li>
            )}
          </ul>
        )}
        {v.evidence.some((e) => e.source === 'closet.panel') && (
          <details className="sr-more">
            <summary>Switch record</summary>
            <EvidenceFrom sources={['closet.panel']} empty={<></>} />
          </details>
        )}
      </div>
    </Sheet>
  );
}

export function SparePanel() {
  const v = useView();
  const seat = useSeat();
  const subj = v.subjectInfo;
  const active = seat === 'trainee' && v.stage !== 'stage1';
  const moved = v.spare.occupiedBy === v.subject;
  return (
    <Sheet paper title="Spare PC" onClose={closePanel} size="narrow">
      <div className="sheet-body">
        <NextBar {...(!active
          ? { text: seat !== 'trainee' ? 'IT decides who uses the spare. Tell your partner if it is free.' : 'Nothing to do with the spare yet.', idle: true }
          : !v.spare.verified ? { text: 'Run each check. A spare only helps if it is **clean**.' }
          : !moved ? { text: `**The spare is clean.** Move ${subj.first} onto it so they can keep working.` }
          : { text: `${subj.first} is working on the spare. Nothing more to do here.`, idle: true })} />
        {active && !v.spare.verified && (
          <SpareCheck
            checks={[
              { id: 'power', label: 'Power', result: 'Power is steady. The spare boots.' },
              { id: 'image', label: 'Clean copy', result: 'Built from the gold image: the clean standard copy.' },
              { id: 'hash', label: 'Fingerprint', result: 'The file fingerprint matches the gold image.' },
              { id: 'agent', label: 'Security software', result: 'The security software is installed and reporting.' },
            ]}
            onAllPassed={() => void dispatch('VERIFY_SPARE')} onSound={onSound} />
        )}
        {active && !moved && (
          <div className="pp-foot">
            {v.spare.verified
              ? <button className="btn primary" onClick={() => dispatch('MOVE_TO_SPARE', v.subject)}>Move {subj.first} to the spare</button>
              : <button className="pp-link" onClick={() => dispatch('MOVE_TO_SPARE', v.subject)}>Move {subj.first} without checking</button>}
          </div>
        )}
        {active && v.evidence.some((e) => e.source === 'spare.pc') && <details className="sr-more"><summary>Spare PC record</summary><EvidenceFrom sources={['spare.pc']} /></details>}
      </div>
    </Sheet>
  );
}

export function WallPanel() {
  const v = useView();
  const events = [...v.events].reverse();
  return (
    <Sheet paper title="Level 3 operations" sub={v.stage === 'stage1' ? 'Friday afternoon' : `Friday · ${fmt(v.clock)}`} onClose={closePanel} size="narrow">
      <div className="sheet-body">
        <NextBar text="A status board for the floor. Read it and close." idle />
        <dl className="pp-board">
          <div><dt>December payroll</dt><dd>{v.payroll === 'submitted' ? 'Submitted' : v.payroll === 'missed' ? 'Missed the 17:00 cut-off' : `${Math.round(v.employees.amina?.progress ?? 0)}% entered, closes 17:00`}</dd></div>
          <div><dt>Backup BKP-FRI-1644</dt><dd>{v.backup.status} · {Math.round(v.backup.progress)}%</dd></div>
          <div><dt>Floor 3 uplink</dt><dd>{v.segment === 'online' ? 'Up' : 'Down'}</dd></div>
        </dl>
        {(events.length > 0 || v.evidence.some((e) => e.source === 'wall.alerts')) && (
          <details className="sr-more">
            <summary>Today's events ({events.length})</summary>
            {events.map((e) => (
              <div key={e.id} className="sr-wallrow"><span className="mono">{fmt(e.at, false)}</span><div><b>{e.title}</b><p className="small">{e.detail}</p><p className="small sr-dim">{e.why}</p></div></div>
            ))}
            <EvidenceFrom sources={['wall.alerts']} empty={<></>} />
          </details>
        )}
      </div>
    </Sheet>
  );
}
