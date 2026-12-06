import { useState } from 'react';
import { EvidenceBag, PatchPanel, SpareCheck, TowerInspect, type HandSound } from './index';


/** Dev-only bench for the hands-on components. Mount it when location.hash === '#hands'. */
export function HandsHarness() {
  const [log, setLog] = useState<string[]>([]);
  const note = (s: string) => setLog((l) => [s, ...l].slice(0, 6));
  const sound = (s: HandSound) => note(`sound: ${s}`);
  return (
    <div className="hs-harness">
      <section>
        <h2>Patch panel</h2>
        <PatchPanel
          ports={[
            { id: 'P1', label: 'Security desk', tag: 'SEC-0001' },
            { id: 'P2', label: 'Reception PC', tag: 'UA-1102' },
            { id: 'P3', label: "Amina's PC", tag: 'UA-1417' },
            { id: 'P4', label: 'Payroll printer', tag: 'PR-0230' },
            { id: 'P5', label: "Daniel's laptop dock", tag: 'UA-1290' },
          ]}
          uplink onUnplug={(id) => note(`unplugged ${id}`)} onSound={sound} />
      </section>
      <section>
        <h2>Find the asset tag</h2>
        <TowerInspect asset="UA-1417" host="FIN-WS-1417" onRead={() => note('asset tag read')} onSound={sound} />
      </section>
      <section>
        <h2>Collect the evidence</h2>
        <EvidenceBag items={['Running processes', 'Network connections', 'Logged-in user']} onSealed={() => note('bag sealed')} onSound={sound} />
      </section>
      <section>
        <h2>Check the spare</h2>
        <SpareCheck onAllPassed={() => note('spare passed')} onSound={sound} checks={[
          { id: 'power', label: 'Power', result: 'Power is steady. The spare boots.' },
          { id: 'disk', label: 'Disk', result: 'Disk is healthy. Nothing left from the last user.' },
          { id: 'net', label: 'Network', result: 'Network link is up on a clean port.' },
          { id: 'patch', label: 'Updates', result: 'Updates are current as of this morning.' },
        ]} />
      </section>
      <aside className="hs-log" aria-live="polite">{log.map((l, i) => <div key={i}>{l}</div>)}</aside>
    </div>
  );
}
