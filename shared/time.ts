export const t = (hms: string): number => {
  const [h, m, s = '0'] = hms.split(':');
  return Number(h) * 3600 + Number(m) * 60 + Number(s);
};

export const fmt = (secs: number, withSeconds = true): string => {
  const s = Math.max(0, Math.floor(secs));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  const p = (n: number) => String(n).padStart(2, '0');
  return withSeconds ? `${p(h)}:${p(m)}:${p(ss)}` : `${p(h)}:${p(m)}`;
};
