// Did the file run? The game keeps the answer (the variant) secret until the results, so during play
// the UI only knows what the player has actually seen: the PC's own security record, the fake login
// window on screen, or the attacker's sign-in method. Undefined means "not found out yet".
import type { ClientView } from '@shared/types';

export function ranKnown(v: ClientView): boolean | undefined {
  if (v.variant) return v.variant === 'B';
  if (v.account?.unknownMethodVisible || v.inboxRuleVisible) return true;
  const edr = v.evidence.find((e) => e.id === 'E-EDR-01');
  if (edr) { const t = JSON.stringify(edr.body); if (/\bRAN\b/.test(t)) return true; if (/BLOCKED/.test(t)) return false; }
  if (v.stage === 'stage1' && v.stage1?.reverifyShown) return true;
  return undefined;
}
