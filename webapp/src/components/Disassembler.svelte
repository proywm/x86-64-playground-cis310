<script>
import { cycleMode } from '../core/labParams';
import { onMount } from "svelte";
import ExecutionCycle from "./ExecutionCycle.svelte";
import { blinkStore, manual_render } from "../core/store";

const blink = blinkStore.getInstance();

//render conditionals
let program_stopped = false;
$: program_stopped = $blinkStore.state === blink.states.PROGRAM_STOPPED;

let elem;
let first_line = "";
let disassebly_fail = false;
let breakpointStatus = '';
let breakpointCount = 0;
let breakpointRunning = false;
export let showCycle = cycleMode === 'on';
export let cycleStepping = false;
let cycle;
let cycleSummary;
let listColumn;

export function step() {
  if (showCycle && cycle) {
    cycleSummary?.scrollIntoView({ block: 'nearest' });
    cycle.stepInstruction();
  } else {
    blink.stepi();
  }
}
let instruction = null;

function updateInstruction() {
  instruction = null;
  if (!showCycle || !elem || $blinkStore.state !== blink.states.PROGRAM_RUNNING || disassebly_fail) return;
  const address = blink.instructionAddress;
  // Locate RIP rather than using Blink's row index, which can highlight the last executed instruction.
  for (const row of elem.rows) {
    const addressButton = row.querySelector('button[data-address]');
    if (!addressButton || BigInt('0x' + addressButton.dataset.address) !== address) continue;
    const bytes = row.querySelector('td.hex')?.textContent.replace(/\s/g, '');
    for (const other of elem.querySelectorAll('tr.rip-next')) other.classList.remove('rip-next');
    row.classList.add('rip-next');
    row.scrollIntoView({ block: 'center' });
    instruction = {
      address,
      mnemonic: row.querySelector('td.str')?.textContent.trim() ?? '',
      byteCount: bytes && /^[a-f0-9]+$/i.test(bytes) && bytes.length % 2 === 0 ? bytes.length / 2 : 0,
    };
    return;
  }
}

function updateBreakpointButtons() {
  breakpointStatus = blink.breakpointStatus;
  breakpointCount = blink.breakpoints.size;
  breakpointRunning = blink.runningToBreakpoint;
  if (!elem) return;
  for (const button of elem.querySelectorAll('button[data-address]')) {
    const address = BigInt('0x' + button.dataset.address);
    const active = blink.breakpoints.has(address);
    button.textContent = active ? '●' : '○';
    button.setAttribute('aria-pressed', String(active));
    button.disabled = breakpointRunning;
  }
}

function getFirstLine(mem, startPtr, line_len) {
	let str = "";
	for (let j = 0; j < line_len; j++) {
		const ch = mem.getUint8(startPtr + j);
		if (!ch) break;
		str += String.fromCharCode(ch);
	}
	return str;
}

function isElementInViewport(el) {
	const rect = el.getBoundingClientRect();
	return (
		rect.bottom > 0 &&
		rect.right > 0 &&
		rect.left <
			(window.innerWidth ||
				document.documentElement.clientWidth) /* or $(window).width() */ &&
		rect.top <
			(window.innerHeight ||
				document.documentElement.clientHeight) /* or $(window).height() */
	);
}

function scrollRip(elem, currline) {
	const old = elem.querySelector(".current");
	if (old) {
		old.classList.remove("current");
	}
	const n = elem.childNodes[currline];
	if (n) {
		n.classList.add("current");
		if (showCycle) {
			n.scrollIntoView({ block: "center" });
		} else if (!isElementInViewport(n)) {
			n.scrollIntoView({ behaviour: "smooth" });
		}
	}
}

function updateDis() {
	if (!blink.m) return;
	if (!elem) return;
	if (
		!(
			blink.state === blink.states.PROGRAM_RUNNING ||
			blink.state === blink.states.PROGRAM_READLINE_PAUSE ||
			blink.state === blink.states.PROGRAM_STOPPED
		)
	) {
		first_line = "";
		elem.replaceChildren();
		return;
	}

	if (
		blink.state === blink.states.PROGRAM_STOPPED &&
		blink.stopReason.loadFail
	) {
		disassebly_fail = true;
		first_line = "";
		return;
	}

	if (blink.state === blink.states.PROGRAM_STOPPED) {
		first_line = "";
	}

	const startPtr = blink.m.getPtr("dis__buffer");
	const lines = blink.m.getPtr("dis__max_lines");
	const line_len = blink.m.getPtr("dis__max_line_len");
	const current_line = blink.m.getPtr("dis__current_line");
	const mem = blink.m.memView;

	//handle disassembler fails
	//TODO: there is a bug where first_line = junk data
	//      after a rip jump to the stack
	if (current_line > lines) {
		// console.log({
		//   startPtr,
		//   lines,
		//   line_len,
		//   current_line
		// })
		disassebly_fail = true;
		return;
	} else {
		disassebly_fail = false;
	}

	let current_first_line = getFirstLine(mem, startPtr, line_len);
	if (current_first_line === first_line) {
		scrollRip(elem, current_line);
	} else {
		first_line = current_first_line;
		// -----------------
		// Redraw everything
		// -----------------
		let str = "";
		for (let i = 0; i < lines; i++) {
			str += "<tr>";
			for (let j = 0; j < line_len; j++) {
				const ch = mem.getUint8(startPtr + i * line_len + j);
				if (!ch) break;
				str += String.fromCharCode(ch);
			}
			str += "</tr>";
		}
		elem.innerHTML = str;
    for (const cell of elem.querySelectorAll('tr:has(td.hex) td.addr')) {
      const address = cell.textContent.trim();
      if (!/^[0-9a-f]{1,16}$/i.test(address)) continue;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'breakpoint';
      button.dataset.address = address;
      button.setAttribute('aria-label', 'Breakpoint at 0x' + address);
      button.addEventListener('click', () => blink.toggleBreakpoint(BigInt('0x' + address)));
      cell.prepend(button, ' ');
    }
		scrollRip(elem, current_line);
	}
}

//rerender the disassembler only when the render event is dispatched
//we are using svelte's store as a dispatch api for our custom
//rendering shenaningans.
//this is faster because this specific component is
//manually updating the DOM, bypassing the optimized svelte renderer
$: if ($manual_render) {
  updateDis();
  updateBreakpointButtons();
  updateInstruction();
}

onMount(async () => {
	updateDis();
  updateBreakpointButtons();
  updateInstruction();
});
</script>

<div class="disass" class:split={showCycle} class:fail={disassebly_fail} class:exit={program_stopped}>
  {#if cycleMode !== 'off'}
  <details class="cycle-view" open={cycleMode === 'on'} on:toggle={(event) => {
    showCycle = event.currentTarget.open;
    updateInstruction();
  }}>
    <summary bind:this={cycleSummary}>Execution cycle</summary>
    {#if showCycle}<ExecutionCycle {instruction} bind:this={cycle} bind:stepping={cycleStepping} />{/if}
  </details>
  {/if}
  <div class="col-list" bind:this={listColumn}>
  <div class="breakpoint-bar">
    {#if showCycle}<span class="rip-legend">▶ = next instruction (RIP). The diagram shows the instruction just executed.</span>{/if}
    <span>Breakpoints: {breakpointCount}. Click a circle to toggle.</span>
    <span role="status">{breakpointStatus}</span>
    {#if breakpointRunning}
      <button class="button" on:click={() => blink.pauseBreakpointRun()}>Pause</button>
    {/if}
  </div>
  {#if disassebly_fail}
    <div class="box">
      <p>Disassembly failed</p>
    </div>
  {/if}
  <table>
    <tbody bind:this={elem} >
      {#each Array(100) as _}
        <tr>
          <td class="addr">0000000</td>
          <td class="hex">00 00</td>
          <td class="str">add 
            <span class="brown">BYTE PTR [</span><span class="red">eax</span><span class="brown">]</span>,
            <span class="red">al</span>
          </td>
        </tr>
      {/each}
    </tbody>
  </table>
  </div>
</div>

<style>
  .cycle-view { padding: .4rem .5rem; }
  /* With the execution cycle open: diagram on the left, instruction list on the right, each scrolling on its own. */
  .split { display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr); height: 100%; }
  .split > .cycle-view, .split > .col-list { overflow: auto; min-height: 0; }
  .split > .col-list { border-left: 1px solid var(--theme-panel-border); }
  .split :global(td.hex) { display: none; }
  .split :global(td.addr) { white-space: nowrap; }
  .rip-legend { color: #f59e0b; font-weight: 600; }
  .split :global(tr.rip-next) { outline: 2px solid #f59e0b; outline-offset: -2px; }
  .split :global(tr.rip-next td.addr)::before { content: "▶ "; color: #f59e0b; }
  summary { cursor: pointer; font-weight: 600; }
  .breakpoint-bar { display: flex; flex-wrap: wrap; gap: .5rem; padding: .25rem .5rem; }
  .disass :global(button.breakpoint) {
    background: transparent;
    border: 0;
    color: inherit;
    cursor: pointer;
    font-family: inherit;
  }
  .disass :global(button.breakpoint[aria-pressed="true"]) { color: #ff775c; }
  .fail{
    background: repeating-linear-gradient(
      -45deg,
      var(--theme-dis-fail-stripebg1),
      var(--theme-dis-fail-stripebg1) 2px,
      var(--theme-dis-fail-stripebg2) 2px,
      var(--theme-dis-fail-stripebg2) 16px
      );
    min-height: calc(100vh - 2rem);
  }
  .fail table{
    display: none;
  }
  .fail .box{
    background-color: var(--theme-dis-fail-boxbg);
    margin: 2rem;
    padding: 1rem;
    border: 1px solid var(--theme-dis-fail-boxborder);
  }
</style>
