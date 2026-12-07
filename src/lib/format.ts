const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Rand with a space as thousands separator: 1396 -> "R1 396". Whole rand unless cents are asked for. */
export function formatRand(value: number | string | null | undefined, opts: { cents?: boolean } = {}): string {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n)) return 'R0';
  const abs = Math.abs(n);
  const fixed = opts.cents ? abs.toFixed(2) : Math.round(abs).toString();
  const [whole, dec] = fixed.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${n < 0 ? '-' : ''}R${grouped}${dec ? `.${dec}` : ''}`;
}

/** "2026-12-04" -> "4 Dec". Adds the year only when it is not this year. Date-only strings are read as local dates. */
export function formatShortDate(value: string | null | undefined): string {
  if (!value) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return `${d.getDate()} ${MONTHS[d.getMonth()]}${sameYear ? '' : ` ${d.getFullYear()}`}`;
}

/** 1 -> "1st", 22 -> "22nd" */
export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
}

/** "12.50" or "12,50" -> 12.5. NaN when it is not a number. */
export function parseRand(text: string): number {
  return parseFloat(text.replace(/\s/g, '').replace(',', '.'));
}
