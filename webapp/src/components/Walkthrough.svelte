<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { blinkStore } from '../core/store';
  import { snippetToAppState } from '../core/appState';
  import { snippets } from '../core/example_snippets';
  import { labExample } from '../core/labParams';

  const seenKey = 'cis310-playground-walkthrough-v1';
  const blink = blinkStore.getInstance();
  const titles = ['Array sum demo', 'Compile the program', 'Set a breakpoint', 'Step through the CPU', 'Inspect registers and memory'];
  let page = 0;
  let dialog: HTMLDialogElement;
  let heading: HTMLHeadingElement;
  let launch: HTMLButtonElement;
  let lesson: HTMLElement;

  $: busy = [blink.states.NOT_READY, blink.states.ASSEMBLING, blink.states.LINKING].includes($blinkStore.state)
    || blink.runningToBreakpoint || blink.nativeExecutionPending;

  onMount(() => {
    // Lab links (?example=...) open straight into the assigned program.
    if (labExample) return;
    try {
      if (localStorage.getItem(seenKey)) return;
    } catch {
      // The tour still works when browser storage is blocked.
    }
    open();
  });

  async function showPage(index: number) {
    page = index;
    await tick();
    lesson.scrollTop = 0;
    heading.focus();
  }

  function open() {
    if (dialog.open) return;
    dialog.showModal();
    void showPage(0);
  }

  function rememberClose() {
    try {
      localStorage.setItem(seenKey, 'seen');
    } catch {
      // This browser may show the tour again on a later visit.
    }
    launch.focus();
  }

  function loadDemo() {
    if (busy) return;
    blink.setready();
    blinkStore.setUploadedElfName(null);
    blinkStore.setAppState(snippetToAppState(snippets.array_sum_NASM));
    dialog.close();
  }
</script>

<button type="button" class="button tour-trigger" bind:this={launch} on:click={open}>Walkthrough</button>

<dialog bind:this={dialog} aria-labelledby="walkthrough-title" on:close={rememberClose}>
  <header>
    <p>NASM Playground walkthrough</p>
    <button type="button" class="close" aria-label="Close walkthrough" on:click={() => dialog.close()}>×</button>
  </header>

  <nav aria-label="Walkthrough steps">
    {#each titles as title, index}
      <button type="button" aria-current={page === index ? 'step' : undefined}
        on:click={() => showPage(index)}>{title}</button>
    {/each}
  </nav>

  <section class="lesson" bind:this={lesson}>
    <h2 id="walkthrough-title" tabindex="-1" bind:this={heading}>{titles[page]}</h2>
    {#if page === 0}
      <p>Follow an x86-64 NASM program that adds three numbers and stores the result in <code>total</code>.</p>
      <div class="example">
        <span><small>Array</small><code>5, 3, 7</code></span>
        <span><small>Running sum</small><code>0 → 5 → 8 → 15</code></span>
      </div>
      <p><strong>Load array sum</strong> replaces the editor contents with the demo. You can also find it under <strong>File → Load example → Array sum (NASM)</strong>.</p>
    {:else if page === 1}
      <ol>
        <li>Load the demo, or paste your own NASM code into the editor and select <strong>Nasm</strong>.</li>
        <li>Click <strong>compile</strong> to assemble, link, and load the program. Check <strong>Terminal</strong> if a message reports an error.</li>
        <li>Use <strong>Disassembly</strong> to see each instruction's address, machine-code bytes, and assembly mnemonic.</li>
      </ol>
    {:else if page === 2}
      <ol>
        <li>Find <code>add rax, [rsi+rcx*8]</code> in <strong>Disassembly</strong>.</li>
        <li>Click the circle beside its address. A filled circle marks the breakpoint. Click it again to remove it.</li>
        <li>Click <strong>continue</strong> to pause just before that instruction. The array sum is still <code>0</code> on the first visit to this breakpoint.</li>
      </ol>
      <p><strong>starti</strong> starts at the entry point and pauses before the first instruction. <strong>run</strong> starts execution. <strong>continue</strong> resumes from a pause.</p>
    {:else if page === 3}
      <p>Expand <strong>Execution cycle</strong> above Disassembly. Click <strong>stepi</strong> once to animate one instruction.</p>
      <dl>
        <dt>Fetch</dt><dd><code>RIP</code> sends the address to Instruction Memory. The bytes move into the Instruction Register.</dd>
        <dt>Decode</dt><dd>Instruction Decode shows the operation and its operands.</dd>
        <dt>Execute</dt><dd>The diagram highlights active buses, data memory, register reads and writes, and the ALU when the instruction uses it.</dd>
      </dl>
      <p>On the first addition, follow <code>5</code> from Data Memory. The ALU adds it to <code>0</code>, and <code>RAX</code> changes to <code>5</code>. Use <strong>Replay last instruction</strong> to see the same transfers again while the program stays paused.</p>
    {:else}
      <p>Inside the diagram's <strong>Register file</strong>, blue marks a read and gold marks a write. In the first addition, <code>RSI</code> holds the array base, <code>RCX</code> holds the index, and <code>RAX</code> holds the running sum. The <strong>Registers</strong> panel shows the full register values.</p>
      <p>Set a breakpoint on the final <code>mov [rip+total], rax</code>, remove the addition breakpoint, then click <strong>continue</strong> and <strong>stepi</strong>. Watch <code>15</code> travel from <code>RAX</code> to Data Memory.</p>
      <p>In <strong>Memory</strong>, choose <strong>Data</strong> for the array and result, <strong>Code</strong> for instruction bytes, or <strong>Stack</strong> to inspect the stack. Enter a hexadecimal address to jump to that location.</p>
    {/if}
  </section>

  <footer>
    <button type="button" class="button load" on:click={loadDemo} disabled={busy}>Load array sum</button>
    <div class="navigation">
      {#if page > 0}<button type="button" class="button" on:click={() => showPage(page - 1)}>Back</button>{/if}
      {#if page < titles.length - 1}
        <button type="button" class="button next" on:click={() => showPage(page + 1)}>Next</button>
      {:else}
        <button type="button" class="button next" on:click={() => dialog.close()}>Done</button>
      {/if}
    </div>
  </footer>
</dialog>

<style>
  .tour-trigger { font-size: .84rem; }
  dialog {
    width: min(43rem, calc(100% - 1.5rem));
    max-height: calc(100dvh - 1.5rem);
    padding: 0;
    background: var(--theme-panel-controls-bg, #20232c);
    color: var(--code-font-color, #edf0f6);
    border: 1px solid var(--theme-panel-border, #4b5363);
    border-radius: .85rem;
    box-shadow: 0 1rem 4rem #0007;
    font: normal 1rem/1.5 system-ui, sans-serif;
  }
  dialog::backdrop { background: #111827b8; }
  header, nav, footer { display: flex; align-items: center; gap: .5rem; }
  header, footer { padding: .65rem 1.25rem; justify-content: space-between; }
  header p { margin: 0; font-weight: 650; }
  .close { background: none; border: 0; color: inherit; font-size: 1.55rem; cursor: pointer; min-width: 2rem; }
  nav { padding: 0 1.25rem .7rem; flex-wrap: wrap; border-bottom: 1px solid var(--theme-panel-border, #4b5363); }
  nav button { color: inherit; background: transparent; border: 1px solid transparent; border-radius: .35rem; padding: .2rem .45rem; font: inherit; font-size: .8rem; cursor: pointer; }
  nav button[aria-current="step"] { border-color: #72bdd5; background: #1598c32c; }
  .lesson { padding: 1rem 1.25rem; min-height: min(16rem, 36dvh); max-height: 50dvh; overflow: auto; }
  h2 { font-size: 1.35rem; margin: 0 0 .65rem; }
  h2:focus { outline: none; }
  .lesson p { margin: .65rem 0; }
  ol { padding-left: 1.45rem; margin: .65rem 0; }
  li + li { margin-top: .45rem; }
  code { font: 600 .9em var(--code-font-family, monospace); overflow-wrap: anywhere; }
  .example { display: flex; flex-wrap: wrap; gap: .45rem 1.5rem; padding: .65rem .8rem; background: #1598c325; border-radius: .4rem; }
  .example small { display: block; }
  dl { display: grid; grid-template-columns: auto 1fr; gap: .45rem .8rem; margin: .8rem 0; }
  dt { font-weight: 650; }
  dd { margin: 0; }
  footer { border-top: 1px solid var(--theme-panel-border, #4b5363); flex-wrap: wrap; }
  .navigation { display: flex; gap: .45rem; margin-left: auto; }
  .load, .next { font-weight: 650; }
  .next { border-color: #72bdd5; background: #1598c32c; }
</style>
