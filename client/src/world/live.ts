// What the office screens show right now. Derived only from the role-filtered view:
// the variant is never read directly, only the facts the view already exposes.
import type { ClientView, GameEvent } from '@shared/types';
import { t } from '@shared/time';
import { DESKS } from './layout';

export type SubjectScreen =
  | { kind: 'normal' }
  | { kind: 'offline' }
  | { kind: 'blocked' }
  | { kind: 'misuse'; method: boolean; sent: 'none' | 'sending' | 'sent'; wave: 'none' | 'sending' | 'sent'; rule: boolean; returned: boolean }
  | { kind: 'signedout'; methodRemoved: boolean };

export const ev = (v: ClientView, id: string): GameEvent | undefined => v.events.find((e) => e.triggerId === id);
const link = (v: ClientView, id: string) => v.chain.find((c) => c.id === id)?.state ?? 'unknown';

export interface Live {
  subjectDesk: string;
  /** The facts in view say the account was taken over (variant B), without reading the variant. */
  takeover: boolean;
  /** The facts in view say the file was blocked (variant A). */
  blocked: boolean;
  /** The stolen session is in use right now. */
  attackerLive: boolean;
  subject: SubjectScreen;
  subjectOnline: boolean;
  danielLure: boolean;
  danielOffline: boolean;
  /** Something on a PC screen worth walking over to see. */
  suspicious: { subject: boolean; daniel: boolean };
}

export function liveOf(v: ClientView): Live {
  const subjectDesk = DESKS.find((d) => d.asset === v.subjectInfo.asset)?.id ?? v.subject;
  const s2 = v.stage === 'stage2';
  const returnedEv = ev(v, 'EV-ATTACKER-RETURNS');
  const takeover = s2 && (
    link(v, 'ran') === 'established' || link(v, 'session') === 'established' || link(v, 'persist') === 'established' ||
    v.account.unknownMethodVisible || v.account.authMethodRemoved || v.inboxRuleVisible || v.inboxRuleRemoved ||
    ['EV-SECOND-WAVE', 'EV-BEACON', 'EV-ATTACKER-RETURNS', 'EV-FAKE-IT-CALL'].some((id) => !!ev(v, id)));
  const blocked = s2 && !takeover && link(v, 'ran') === 'ruled-out';
  const returnedLive = !!returnedEv && !v.account.authMethodRemoved && (v.account.revokedAt ?? 0) <= returnedEv.at;
  const attackerLive = takeover && !v.account.disabled && (!v.account.sessionsRevoked || returnedLive);
  const sub = DESKS.find((d) => d.id === subjectDesk)!;
  const subjectOnline = (v.ports[sub.asset] ?? 'online') === 'online' && v.segment === 'online';
  const c = v.clock;
  const phase = (at: number, span = 25): 'none' | 'sending' | 'sent' => (c < at ? 'none' : c < at + span ? 'sending' : 'sent');
  const wave = ev(v, 'EV-SECOND-WAVE');
  let subject: SubjectScreen = { kind: 'normal' };
  if (!s2) subject = { kind: 'normal' };
  else if (!subjectOnline) subject = { kind: 'offline' };
  else if (attackerLive) subject = {
    kind: 'misuse',
    method: c >= t('16:44:05') && !v.account.authMethodRemoved,
    sent: phase(t('16:45:00')),
    wave: wave ? phase(wave.at - 10) : 'none',
    rule: c >= t('16:46:22') && !v.inboxRuleRemoved,
    returned: returnedLive,
  };
  else if (takeover && (v.account.sessionsRevoked || v.account.disabled)) subject = { kind: 'signedout', methodRemoved: v.account.authMethodRemoved };
  else if (blocked) subject = { kind: 'blocked' };
  const danielDesk = DESKS.find((d) => d.id === 'daniel')!;
  const danielOffline = s2 && (!!ev(v, 'EV-DANIEL-OFFLINE') && ((v.ports[danielDesk.asset] ?? 'online') !== 'online' || v.segment !== 'online'));
  const danielLure = s2 && !!wave;
  const readDaniel = v.evidence.some((e) => e.source === 'daniel.pc');
  return {
    subjectDesk, takeover, blocked, attackerLive, subject, subjectOnline, danielLure, danielOffline,
    suspicious: {
      subject: subject.kind === 'misuse',
      daniel: danielLure && !danielOffline && !readDaniel,
    },
  };
}

/** A short string that changes exactly when the subject's screen content changes. */
export function subjectSig(s: SubjectScreen): string {
  return s.kind === 'misuse' ? `m:${s.method}:${s.sent}:${s.wave}:${s.rule}:${s.returned}` : s.kind === 'signedout' ? `o:${s.methodRemoved}` : s.kind;
}
