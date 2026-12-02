<script lang="ts">
import { get } from 'svelte/store';
import { blinkStore, manual_render } from '../core/store';

type Instruction = { address: bigint; mnemonic: string; byteCount: number };
type Phase = 'ready' | 'fetch' | 'decode' | 'execute';
type Change = { name: string; before: bigint; after: bigint };

export let instruction: Instruction | null = null;

const blink = blinkStore.getInstance();
const registers = [
  'rax', 'rbx', 'rcx', 'rdx', 'rsi', 'rdi', 'rbp', 'rsp',
  'r8', 'r9', 'r10', 'r11', 'r12', 'r13', 'r14', 'r15', 'flags',
] as const;
const steps = ['fetch', 'decode', 'execute'] as const;
const arithmetic = /^(add|sub|inc|dec|adc|sbb|mul|imul|div|idiv|and|or|xor|neg|cmp|test|shl|shr|sar)\b/i;
const hex = (value: bigint) => '0x' + value.toString(16);
const showByte = (byte: number | null) => byte === null ? '??' : byte.toString(16).padStart(2, '0');

let phase: Phase = 'ready';
let observedRender = -1;
let canStep = false;
let pending: Instruction | null = null;
let bytes: (number | null)[] = [];
let nextAddress: bigint | null = null;
let changes: Change[] = [];
let writes: { address: bigint; before: number | null; after: number | null }[] = [];
let message = '';
let executionUnit = 'Execute';

$: executionUnit = pending && arithmetic.test(pending.mnemonic) ? 'ALU' : 'Execute';
$: sync($manual_render, $blinkStore.state);

function sync(render: number, state: string) {
  canStep = state === blink.states.PROGRAM_RUNNING && !blink.runningToBreakpoint && !blink.nativeExecutionPending;
  if (render === observedRender) return;
  observedRender = render;
  phase = 'ready';
  pending = null;
  bytes = [];
  nextAddress = null;
  changes = [];
  writes = [];
  message = '';
}

function fetch() {
  const address = blink.instructionAddress;
  pending = instruction?.address === address ? instruction : { address, mnemonic: '', byteCount: 0 };
  bytes = blink.readGuestMemory(address, pending.byteCount || 1);
  nextAddress = null;
  changes = [];
  writes = [];
  message = '';
  phase = 'fetch';
}

function execute() {
  const before = registers.map(name => blink.m.readU64(name));
  const dataStart = blink.dataAddress;
  const beforeData = dataStart === null ? [] : blink.readGuestMemory(dataStart, 64);

  blink.stepi();
  observedRender = get(manual_render);

  nextAddress = blink.instructionAddress;
  changes = registers.flatMap((name, index) => {
    const after = blink.m.readU64(name);
    return before[index] === after ? [] : [{ name: name === 'flags' ? 'RFLAGS' : name.toUpperCase(), before: before[index], after }];
  });
  writes = dataStart === null ? [] : blink.readGuestMemory(dataStart, 64).flatMap((after, index) =>
    beforeData[index] === after ? [] : [{ address: dataStart + BigInt(index), before: beforeData[index], after }],
  );
  if (blink.state === blink.states.PROGRAM_STOPPED) message = blink.stopReason?.details ?? 'Program stopped.';
  if (blink.state === blink.states.PROGRAM_READLINE_PAUSE) message = 'Waiting for input in Terminal.';
  phase = 'execute';
}

function stepPhase() {
  if (!canStep) return;
  if (phase === 'ready' || phase === 'execute') fetch();
  else if (phase === 'fetch') phase = 'decode';
  else execute();
}

function stepInstruction() {
  if (!canStep) return;
  if (phase === 'ready' || phase === 'execute') fetch();
  execute();
}
</script>

<section aria-label="Execution cycle diagram" class="cycle">
  <div class="cycle-actions">
    <button type="button" class="button" on:click={stepPhase} disabled={!canStep}>Step phase</button>
    <button type="button" class="button" on:click={stepInstruction} disabled={!canStep}>Step instruction</button>
  </div>
  <ol aria-label="Execution phases">
    {#each steps as step}
      <li aria-current={phase === step ? 'step' : undefined} class:active={phase === step}>{step}</li>
    {/each}
  </ol>
  <p class="summary">Fetch and Decode preview the next instruction. Execute advances the emulator by one instruction.</p>
  {#if pending}
    <div class="flow" aria-label="Instruction and register data flow">
      <div class="node" class:active={phase === 'fetch'}>
        <strong>RIP</strong>
        <code>{hex(pending.address)}</code>
      </div>
      <div class="arrow">↓ Instruction address</div>
      <div class="node" class:active={phase === 'fetch'}>
        <strong>Code memory</strong>
        <code>{bytes.map(showByte).join(' ')}{pending.byteCount === 0 ? ' …' : ''}</code>
      </div>
      <div class="arrow">↓ Instruction bytes</div>
      <div class="node" class:active={phase === 'decode'}>
        <strong>Decoder</strong>
        {#if phase === 'fetch'}
          <span>Step to Decode to reveal the instruction.</span>
        {:else}
          <code>{pending.mnemonic || 'Disassembly unavailable at this address.'}</code>
        {/if}
      </div>
      <div class="arrow">↓ Decoded operation</div>
      <div class="node" class:active={phase === 'execute'}>
        <strong>{executionUnit === 'ALU' && phase !== 'fetch' ? 'ALU and observed changes' : 'Registers and data memory'}</strong>
        {#if phase === 'execute'}
          {#if changes.length}
            <ul aria-label="Register changes">
              {#each changes as change}
                <li><code>{change.name} {hex(change.before)} → {hex(change.after)}</code></li>
              {/each}
            </ul>
          {:else}
            <span>No general-purpose register or flag changed.</span>
          {/if}
          {#if writes.length}
            <ul aria-label="Changed data bytes">
              {#each writes as byte}
                <li><code>[{hex(byte.address)}] {showByte(byte.before)} → {showByte(byte.after)}</code></li>
              {/each}
            </ul>
          {/if}
          <small>Data changes shown for the first 64 bytes of the writable segment. Use Memory to inspect other addresses.</small>
        {:else}
          <span>Step to Execute to see what changes.</span>
        {/if}
      </div>
    </div>
    <p role="status">{#if nextAddress !== null}RIP after execution <code>{hex(nextAddress)}</code>. {/if}{message}</p>
  {:else if !canStep}
    <p role="status">Compile a program or pause execution to start stepping.</p>
  {/if}
</section>

<style>
  .cycle { margin: .35rem 0; font-size: .8rem; line-height: 1.35; }
  .summary { font-size: .75rem; }
  .cycle-actions { display: flex; flex-wrap: wrap; gap: .35rem; }
  p { margin: .45rem 0; }
  ol { display: flex; flex-wrap: wrap; gap: .3rem; list-style: none; padding: 0; margin: .55rem 0; }
  ol li { text-transform: capitalize; padding: .2rem .45rem; border: 1px solid currentColor; border-radius: .25rem; }
  .flow { display: grid; gap: .15rem; }
  .node { border: 1px solid var(--theme-hex-section-border, currentColor); border-radius: .35rem; padding: .25rem .45rem; }
  .node strong, .node > code, .node > span, .node > small { display: block; overflow-wrap: anywhere; }
  .active { box-shadow: inset .22rem 0 var(--theme-focus, #288fb0); background: var(--theme-hex-section-blue, #2580a22b); font-weight: 600; }
  .arrow { padding-left: .5rem; }
  ul { margin: .25rem 0; padding-left: 1rem; }
  code { font-family: var(--code-font-family, monospace); }
</style>
