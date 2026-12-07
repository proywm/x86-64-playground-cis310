/**
 * Classroom link option, read once when the page loads.
 *   ?example=<snippet id>  open a built-in example (e.g. linear_search_NASM)
 * The option stays in the address bar so that a reload keeps it.
 */
const params = new URLSearchParams(document.location.search);

export const labExample: string | null = params.get('example');

export function labQueryString(): string {
  return labExample ? `?example=${encodeURIComponent(labExample)}` : '';
}
