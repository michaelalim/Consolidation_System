const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
  'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const SCALES = ['', 'thousand', 'million', 'billion', 'trillion'];

function below1000(n: number): string {
  const parts: string[] = [];
  if (n >= 100) {
    parts.push(`${ONES[Math.floor(n / 100)]} hundred`);
    n %= 100;
  }
  if (n >= 20) {
    parts.push(TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : ''));
  } else if (n > 0) {
    parts.push(ONES[n]);
  }
  return parts.join(' ');
}

/**
 * An amount in words, the way it is written on checks: "Seven million five hundred fifty-five
 * thousand eight hundred forty-five and 23/100". Used to catch a missing or extra digit.
 */
export function amountInWords(value: number): string {
  if (!isFinite(value)) return '';
  const negative = value < 0;
  const cents = Math.round(Math.abs(value) * 100);
  let whole = Math.floor(cents / 100);
  const centPart = String(cents % 100).padStart(2, '0');
  if (whole >= 1e15) return '';
  const groups: string[] = [];
  let scale = 0;
  while (whole > 0) {
    const chunk = whole % 1000;
    if (chunk) groups.unshift(below1000(chunk) + (SCALES[scale] ? ` ${SCALES[scale]}` : ''));
    whole = Math.floor(whole / 1000);
    scale++;
  }
  const words = groups.length ? groups.join(' ') : 'zero';
  const text = `${words} and ${centPart}/100`;
  return (negative ? 'minus ' : '') + text.charAt(0).toUpperCase() + text.slice(1);
}
