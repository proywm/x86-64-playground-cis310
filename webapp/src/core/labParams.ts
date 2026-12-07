/**
 * Classroom link options, read once when the page loads.
 *   ?example=<snippet id>  open a built-in example (e.g. linear_search_NASM)
 *   ?cycle=off             hide the Execution cycle panel
 *   ?cycle=on              open the Execution cycle panel
 * These options stay in the address bar so that a reload keeps them.
 */
const params = new URLSearchParams(document.location.search);

export const labExample: string | null = params.get('example');
const cycle = params.get('cycle');
export const cycleMode: 'off' | 'on' | 'default' =
  cycle === 'off' ? 'off' : cycle === 'on' ? 'on' : 'default';

export function labQueryString(): string {
  const kept = new URLSearchParams();
  if (labExample) kept.set('example', labExample);
  if (cycleMode !== 'default') kept.set('cycle', cycleMode);
  const q = kept.toString();
  return q ? `?${q}` : '';
}
