<script lang="ts">
import { onDestroy } from 'svelte';
import { get } from 'svelte/store';
import ExecutionDatapath from './ExecutionDatapath.svelte';
import { blinkStore, manual_render } from '../core/store';

type Instruction = { address: bigint; mnemonic: string; byteCount: number };
type Phase = 'ready' | 'fetch' | 'decode' | 'execute';
type Change = { name: string; before: bigint; after: bigint };
type RegisterActivity = Change & { read: boolean; written: boolean };
const readWriteOpcode = /^(add|sub|inc|dec|adc|sbb|and|or|xor|neg|shl|shr|sar)$/i;
const legacyAliases = [
  ['rax', 'eax', 'ax', 'al', 'ah'], ['rbx', 'ebx', 'bx', 'bl', 'bh'],
  ['rcx', 'ecx', 'cx', 'cl', 'ch'], ['rdx', 'edx', 'dx', 'dl', 'dh'],
  ['rsi', 'esi', 'si', 'sil'], ['rdi', 'edi', 'di', 'dil'],
  ['rbp', 'ebp', 'bp', 'bpl'], ['rsp', 'esp', 'sp', 'spl'],
] as const;

function registerName(token: string) {
  return legacyAliases.find(aliases => aliases.some(alias => alias === token))?.[0]
    ?? /^(r(?:[89]|1[0-5]))[dwb]?$/.exec(token)?.[1];
}

function registerActivity(mnemonic: string, before: Map<string, bigint>): RegisterActivity[] {
  const [opcode, text = ''] = mnemonic.trim().toLowerCase().split(/\s+(.+)/, 2);
  const loadOrCopy = move.test(opcode) || opcode === 'lea';
  const readWrite = readWriteOpcode.test(opcode);
  const destinationWritten = loadOrCopy || readWrite;
  const reads = new Set<string>();
  const writes = new Set<string>();
  if (destinationWritten || comparison.test(opcode)) {
    for (const [index, operand] of text.split(',').entries()) {
      const memory = operand.includes('[');
      const tokens = memory ? operand.match(/\b[a-z][a-z0-9]*\b/g) ?? [] : [operand.trim()];
      for (const token of tokens) {
        const name = registerName(token);
        if (!name) continue;
        if (index === 0 && !memory && destinationWritten) writes.add(name);
        if (index > 0 || memory || !loadOrCopy) reads.add(name);
      }
    }
  }

  return Array.from(before, ([name, value]) => {
    const after = blink.m.readU64(name as typeof registers[number]);
    return { name: name.toUpperCase(), before: value, after, read: reads.has(name), written: writes.has(name) || value !== after };
  }).filter(effect => effect.name !== 'FLAGS' && (effect.read || effect.written))
    .sort((a, b) => Number(b.written) - Number(a.written));
}

export let instruction: Instruction | null = null;
export let stepping = false;

const blink = blinkStore.getInstance();
const registers = [
  'rax', 'rbx', 'rcx', 'rdx', 'rsi', 'rdi', 'rbp', 'rsp',
  'r8', 'r9', 'r10', 'r11', 'r12', 'r13', 'r14', 'r15', 'flags',
] as const;
const steps = ['fetch', 'decode', 'execute'] as const;
const phaseDuration = 1050;
const arithmetic = /^(add|sub|inc|dec|adc|sbb|mul|imul|div|idiv|and|or|xor|neg|cmp|test|shl|shr|sar)$/i;
const move = /^(mov|movsx|movsxd|movzx)$/i;
const comparison = /^(cmp|test)$/i;

function explainOperation(mnemonic: string) {
  const [opcode, operandText = ''] = mnemonic.trim().split(/\s+(.+)/, 2);
  const [destination = '', ...sources] = operandText.split(',');
  const alu = arithmetic.test(opcode);
  // Stack instructions touch data memory without a bracketed operand.
  if (/^(call|push)$/i.test(opcode)) return { alu: false, read: false, write: true };
  if (/^(ret|pop)$/i.test(opcode)) return { alu: false, read: true, write: false };
  if (!alu && !move.test(opcode)) return { alu, read: false, write: false };
  const memoryDestination = destination.includes('[');
  return {
    alu,
    read: sources.some(source => source.includes('[')) || (alu && memoryDestination),
    write: memoryDestination && !comparison.test(opcode),
  };
}

const hex = (value: bigint) => '0x' + value.toString(16);
const showByte = (byte: number | null) => byte === null ? '??' : byte.toString(16).padStart(2, '0');

type Access = NonNullable<ReturnType<typeof blink.lastDataAccess>>;
type Trace = {
  instruction: Instruction;
  bytes: (number | null)[];
  nextAddress?: bigint;
  changes: Change[];
  registerActivity: RegisterActivity[];
  read: Access | null;
  write: Access | null;
  inputs: string;
  result: string;
  message: string;
};

const newTrace = (instruction: Instruction, bytes: (number | null)[]): Trace => ({
  instruction, bytes, changes: [], registerActivity: [], read: null, write: null, inputs: '', result: '', message: '',
});
const formatValue = (value: bigint) => value.toString(10);
function memoryValue(access: Access | null): string {
  if (!access) return '';
  if (access.bytes.some(byte => byte === null)) return access.bytes.map(showByte).join(' ');
  if (access.size > access.bytes.length) return access.bytes.map(showByte).join(' ') + ' …';
  return formatValue(access.bytes.reduceRight((value, byte) => (value << 8n) + BigInt(byte ?? 0), 0n));
}

let phase: Phase = 'ready';
let observedRender = -1;
let canStep = false;
let live: Trace | null = null;
let last: Trace | null = null;
let replayPhase: Phase | null = null;
let stepTimer: ReturnType<typeof setTimeout> | undefined;
let replayTimer: ReturnType<typeof setTimeout> | undefined;
let motion = 0;

$: sync($manual_render, $blinkStore.state);
$: shownPhase = replayPhase ?? phase;
$: shown = replayPhase ? last : live;
$: operation = explainOperation(shown?.instruction.mnemonic ?? '');
$: opcode = shown?.instruction.mnemonic.split(/\s/, 1)[0].toUpperCase() ?? '';
$: byteText = shown?.bytes.map(showByte).join(' ') ?? '';
$: packets = shown ? {
  'fetch-address': hex(shown.instruction.address),
  'fetch-bytes': byteText,
  decode: byteText,
  'register-control': opcode,
  'alu-control': opcode,
  'alu-input': shown.inputs,
  'alu-result': shown.result,
  'data-address': shown.write ? hex(shown.write.address) : shown.read ? hex(shown.read.address) : '',
  read: memoryValue(shown.read),
  write: memoryValue(shown.write),
  'memory-control': operation.write ? 'WRITE' : 'READ',
} : {};

function sync(render: number, state: string) {
  canStep = state === blink.states.PROGRAM_RUNNING && !blink.runningToBreakpoint && !blink.nativeExecutionPending;
  if (render === observedRender) return;
  observedRender = render;
  stopStep();
  stopReplay();
  phase = 'ready';
  live = null;
  last = null;
}

function fetch() {
  const address = blink.instructionAddress;
  const next = instruction?.address === address ? instruction : { address, mnemonic: '', byteCount: 0 };
  live = newTrace(next, blink.readGuestMemory(address, next.byteCount || 1));
  phase = 'fetch';
}

function execute() {
  if (!live) return;
  const before = new Map(registers.map(name => [name, blink.m.readU64(name)]));
  const operation = explainOperation(live.instruction.mnemonic);
  const traced = operation.read || operation.write ? blink.traceNextInstruction() : null;

  blink.stepi();
  observedRender = get(manual_render);

  const observedRead = operation.read && traced?.read ? blink.lastDataAccess('read') : null;
  const write = operation.write && traced?.write ? blink.lastDataAccess('write') : null;
  // The read bytes come from live memory after the step. Skip reads that the same instruction overwrote.
  const read = observedRead && write && observedRead.address === write.address ? null : observedRead;
  const changes = registers.flatMap(name => {
    const previous = before.get(name)!;
    const after = blink.m.readU64(name);
    return previous === after ? [] : [{ name: name === 'flags' ? 'RFLAGS' : name.toUpperCase(), before: previous, after }];
  });
  let inputs = '';
  let result = '';
  if (operation.alu) {
    const operands = live.instruction.mnemonic.trim().split(/\s+(.+)/, 2)[1]?.split(',').map(x => x.trim()) ?? [];
    inputs = operands.map(operand => {
      const registerValue = before.get(operand as typeof registers[number]);
      if (registerValue !== undefined) return formatValue(registerValue);
      if (operand.includes('[')) return write ? '' : memoryValue(read);
      if (/^(?:-?\d+|0x[\da-f]+)$/i.test(operand)) return formatValue(BigInt(operand));
      return '';
    }).filter(Boolean).join(', ');
    const destination = operands[0] as typeof registers[number];
    if (!comparison.test(live.instruction.mnemonic.split(/\s/, 1)[0]) && before.has(destination)) {
      result = formatValue(blink.m.readU64(destination));
    }
  }
  const message = blink.state === blink.states.PROGRAM_STOPPED ? blink.stopReason?.details ?? 'Program stopped.'
    : blink.state === blink.states.PROGRAM_READLINE_PAUSE ? 'Waiting for input in Terminal.' : '';
  live = { ...live, nextAddress: blink.instructionAddress, changes, registerActivity: registerActivity(live.instruction.mnemonic, before), read, write, inputs, result, message };
  last = live;
  phase = 'execute';
}

export function stepInstruction() {
  if (!canStep || stepping) return;
  stopReplay();
  stepping = true;
  fetch();
  motion++;
  stepTimer = setTimeout(() => {
    phase = 'decode';
    motion++;
    stepTimer = setTimeout(() => {
      if (canStep && live?.instruction.address === blink.instructionAddress) {
        execute();
        motion++;
      }
      stopStep();
    }, phaseDuration);
  }, phaseDuration);
}

function stopStep() {
  clearTimeout(stepTimer);
  stepping = false;
}

function stopReplay() {
  clearTimeout(replayTimer);
  replayPhase = null;
}

function replay() {
  if (!last || stepping) return;
  stopReplay();
  const frames = ['fetch', 'decode', 'execute'] as const;
  function show(index: number) {
    if (index === frames.length) {
      stopReplay();
      return;
    }
    replayPhase = frames[index];
    motion++;
    replayTimer = setTimeout(() => show(index + 1), index === 2 ? 1500 : phaseDuration);
  }
  show(0);
}

onDestroy(() => {
  stopStep();
  stopReplay();
});
</script>

<section aria-label="Execution cycle diagram" class="cycle">
  <div class="cycle-heading">
    <ol aria-label="Execution phases">
      {#each steps as step}
        <li aria-current={shownPhase === step ? 'step' : undefined} class:active={shownPhase === step}>{step}</li>
      {/each}
    </ol>
    <button type="button" class="button" on:click={replay} disabled={!last || stepping || replayPhase !== null}>Replay last instruction</button>
  </div>
  <p class="summary">Use <kbd>stepi</kbd> to play Fetch, Decode, and Execute for one instruction.</p>
  <ExecutionDatapath phase={shownPhase} address={shown ? hex(shown.instruction.address) : ''}
    {...operation} {packets} {motion} registerActivity={shown?.registerActivity ?? []} />
  <ul class="bus-key" aria-label="Bus colors">
    <li class="address">Address</li>
    <li class="data">Data</li>
    <li class="control">Control</li>
  </ul>
  {#if shown}
    <div class="evidence" aria-live="polite">
      {#if replayPhase}<strong>Replay</strong>{/if}
      <div><strong>Bytes</strong> <code>{byteText}{shown.instruction.byteCount === 0 ? ' …' : ''}</code></div>
      {#if shownPhase !== 'fetch'}
        <div><strong>Instruction</strong> <code>{shown.instruction.mnemonic || 'Disassembly unavailable'}</code></div>
      {/if}
      {#if shownPhase === 'execute'}
        {#if shown.read}<div><strong>Read</strong> <code>[{hex(shown.read.address)}] → {memoryValue(shown.read)}</code></div>{/if}
        {#if shown.inputs}<div><strong>ALU</strong> <code>{shown.inputs}{shown.result ? ' → ' + shown.result : ''}</code></div>{/if}
        {#if shown.write}<div><strong>Write</strong> <code>{memoryValue(shown.write)} → [{hex(shown.write.address)}]</code></div>{/if}
        {#if shown.changes.length}
          <ul aria-label="Register changes">
            {#each shown.changes as change}
              <li><code>{change.name} {hex(change.before)} → {hex(change.after)}</code></li>
            {/each}
          </ul>
        {/if}
        <div>{#if shown.nextAddress !== undefined}<strong>Next RIP</strong> <code>{hex(shown.nextAddress)}</code>. {/if}{shown.message}</div>
      {/if}
    </div>
  {:else if !canStep}
    <p role="status">Compile a program or pause execution to start stepping.</p>
  {/if}
</section>

<style>
  .cycle { margin: .35rem 0; font-size: .8rem; line-height: 1.35; }
  .summary { font-size: .75rem; }
  .cycle-heading { display: flex; flex-wrap: wrap; gap: .35rem 1rem; align-items: center; justify-content: space-between; }
  p { margin: .45rem 0; }
  ol { display: flex; flex-wrap: wrap; gap: .3rem; list-style: none; padding: 0; margin: .55rem 0; }
  ol li { text-transform: capitalize; padding: .2rem .45rem; border: 1px solid currentColor; border-radius: .25rem; }
  .bus-key { display: flex; flex-wrap: wrap; gap: .65rem; list-style: none; padding: 0; }
  .bus-key li::before { content: ''; display: inline-block; width: .75rem; height: .17rem; margin: 0 .2rem .17rem 0; background: var(--bus); }
  .address { --bus: #d78a18; }
  .data { --bus: #1598c3; }
  .control { --bus: #ef607f; }
  .evidence { border-top: 1px solid var(--theme-hex-section-border, currentColor); overflow-wrap: anywhere; }
  .active { box-shadow: inset .22rem 0 var(--theme-focus, #288fb0); background: var(--theme-hex-section-blue, #2580a22b); font-weight: 600; }
  ul { margin: .25rem 0; padding-left: 1rem; }
  code { font-family: var(--code-font-family, monospace); }
</style>
