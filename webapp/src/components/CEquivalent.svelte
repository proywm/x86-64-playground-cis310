<script lang="ts">
// Read-only C version of a lab example, written with goto so that each line
// matches the assembly (same labels, one condition per jump).
export let code: string;

const KW = /\b(long|unsigned|void|if|goto|return)\b/g;
function esc(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function highlight(line: string) {
  const c = line.indexOf('//');
  const body = c >= 0 ? line.slice(0, c) : line;
  const comment = c >= 0 ? line.slice(c) : '';
  let h = esc(body);
  const label = h.match(/^(\w+):/);
  if (label) h = `<span class="lbl">${label[1]}</span>:` + h.slice(label[0].length);
  h = h.replace(KW, '<span class="kw">$1</span>').replace(/\b(\d+)\b/g, '<span class="num">$1</span>');
  return h + (comment ? `<span class="cm">${esc(comment)}</span>` : '');
}
$: lines = code.split('\n').map(highlight);
</script>

<div class="cview">
  <pre>{#each lines as l}<code>{@html l}</code>
{/each}</pre>
</div>

<style>
  .cview { height: 100%; overflow: auto; background-color: var(--theme-panel-bg); }
  pre { margin: 0; padding: .4rem .6rem; font-family: var(--code-font-family); font-size: .78rem; line-height: 1.32; }
  pre :global(.kw) { color: #7dd3fc; }
  pre :global(.lbl) { color: #f5a65b; }
  pre :global(.num) { color: #c4b5fd; }
  pre :global(.cm) { color: #8b949e; }
</style>
