<script lang="ts">
export let phase: 'ready' | 'fetch' | 'decode' | 'execute';
export let address = '';
export let read = false;
export let write = false;
export let alu = false;
export let packets: Record<string, string>;
export let motion: number;
export let registerActivity: { name: string; before: bigint; after: bigint; read: boolean; written: boolean }[] = [];

const formatRegister = (value: bigint) => '0x' + value.toString(16);
function compactRegister(value: bigint, limit = 6) {
  const formatted = formatRegister(value);
  return formatted.length > limit ? formatted.slice(0, 4) + '…' + formatted.slice(-2) : formatted;
}

$: fetching = phase === 'fetch';
$: decoding = phase === 'decode';
$: executing = phase === 'execute';
$: visibleRegisters = executing ? registerActivity : [];
$: registerHeight = Math.max(45, 16 + visibleRegisters.length * 13);
$: diagramExtension = registerHeight - 45;
$: routes = [
  { id: 'fetch-address', bus: 'address', lit: fetching, path: 'M109 43 H247' },
  { id: 'fetch-bytes', bus: 'data', lit: fetching, path: 'M247 68 H214 V88 H109' },
  { id: 'decode', bus: 'data', lit: decoding, path: 'M64 104 V126' },
  { id: 'register-control', bus: 'control', lit: executing, path: 'M109 141 H160 V157' },
  { id: 'alu-control', bus: 'control', lit: executing && alu, path: 'M64 154 V174' },
  { id: 'alu-input', bus: 'data', lit: executing && alu, path: 'M119 182 H106' },
  { id: 'alu-result', bus: 'data', lit: executing && alu, path: 'M106 197 H119' },
  { id: 'data-address', bus: 'address', lit: executing && (read || write), path: 'M180 157 V108 H284 V132' },
  { id: 'read', bus: 'data', lit: executing && read, path: 'M247 144 H223 V170 H200' },
  { id: 'write', bus: 'data', lit: executing && write, path: 'M200 185 H225 V157 H247' },
  { id: 'memory-control', bus: 'control', lit: executing && (read || write), path: `M18 148 H11 V${209 + diagramExtension} H272 V167` },
];

function beginPacket(node: SVGGElement) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (const animation of node.querySelectorAll<SVGAnimationElement>('animateMotion, animate')) {
    animation.beginElement();
  }
}

function compact(value: string): string {
  return value.length > 24 ? value.slice(0, 21) + '…' : value;
}
</script>

<svg class="datapath" viewBox={`0 0 330 ${218 + diagramExtension}`} role="img" aria-label="Teaching datapath with RIP, Instruction Register, Instruction Decode, register file, ALU, Instruction Memory, and Data Memory">
  <defs>
    <marker id="cycle-arrow" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto">
      <path d="M0 0 L5 2.5 L0 5 Z" fill="context-stroke" />
    </marker>
  </defs>

  <rect class="area" x="3" y="4" width="206" height={208 + diagramExtension} rx="12" />
  <text class="area-label" x="15" y="21">CPU</text>
  <rect class="area" x="240" y="4" width="87" height={208 + diagramExtension} rx="12" />
  <text class="area-label" x="249" y="21">Memory</text>

  {#each routes as route (route.id)}
    <path data-route={route.id} class="route {route.bus}" class:lit={route.lit}
      d={route.path} marker-end="url(#cycle-arrow)" />
  {/each}

  <g class="node" class:enabled={fetching}>
    <rect x="18" y="29" width="91" height="33" rx="5" />
    <text x="64" y="42">RIP</text>
    <text class="value" x="64" y="55">{address || '—'}</text>
  </g>
  <g class="node" class:enabled={fetching || decoding}>
    <rect x="18" y="73" width="91" height="31" rx="5" />
    <text x="64" y="87">Instruction</text>
    <text x="64" y="99">Register</text>
  </g>
  <g class="node" class:enabled={decoding || executing}>
    <rect x="18" y="126" width="91" height="28" rx="5" />
    <text x="64" y="138">Instruction</text>
    <text x="64" y="149">Decode</text>
  </g>
  <g class="node" class:enabled={executing && alu}>
    <path d="M22 174 H106 L96 202 H32 Z" />
    <text x="64" y="193">ALU</text>
  </g>
  <g class="node" class:enabled={executing}>
    <rect x="116" y="157" width="84" height={registerHeight} rx="5" />
    {#if visibleRegisters.length}
      <text class="register-heading" x="158" y="166">Register file</text>
      {#key motion}
        {#each visibleRegisters as effect, index (effect.name)}
          {@const y = 169 + index * 13}
          {@const changed = effect.before !== effect.after}
          <g class="register-row" class:written={effect.written} data-register={effect.name}>
            <title>{effect.name} {effect.read && effect.written ? 'read and written' : effect.written ? 'written' : 'read'}. {formatRegister(effect.before)}{changed ? ' → ' + formatRegister(effect.after) : ''}</title>
            <rect x="120" {y} width="76" height="12" rx="2.5" />
            <text class="register-name" x="123" y={y + 8.5}>{effect.name}</text>
            <text class="register-value" x="193" y={y + 8.5}>
              {#if changed}<tspan>{compactRegister(effect.before)} → </tspan>{/if}<tspan class:changed>{compactRegister(effect.after, changed ? 6 : 10)}</tspan>
            </text>
          </g>
        {/each}
      {/key}
    {:else}
      <text x="158" y="177">Register</text>
      <text x="158" y="190">file</text>
    {/if}
  </g>
  <g class="node" class:enabled={fetching}>
    <rect x="247" y="32" width="73" height="47" rx="5" />
    <text x="283" y="51">Instruction</text>
    <text x="283" y="64">Memory</text>
  </g>
  <g class="node" class:enabled={executing && (read || write)}>
    <rect x="247" y="132" width="73" height="35" rx="5" />
    <text x="283" y="147">Data</text>
    <text x="283" y="160">memory</text>
  </g>

  {#key motion}
    {#each routes as route (route.id)}
      {#if route.lit && packets[route.id]}
        {@const value = compact(packets[route.id])}
        {@const width = Math.max(13, value.length * 4.8 + 9)}
        <g class="packet {route.bus}" use:beginPacket aria-hidden="true" opacity="0">
          <rect x={-width / 2} y="-9" width={width} height="16" rx="4" />
          <text y="2">{value}</text>
          <animateMotion path={route.path} dur="920ms" begin="indefinite" fill="freeze" />
          <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.1;0.83;1" dur="920ms" begin="indefinite" fill="freeze" />
        </g>
      {/if}
    {/each}
  {/key}
</svg>

<style>
  .datapath {
    display: block;
    width: 100%;
    max-width: 44rem;
    max-height: max(240px, calc(100dvh - 120px));
    margin: .3rem auto;
    color: var(--code-font-color, currentColor);
  }
  .area { fill: color-mix(in srgb, currentColor 5%, transparent); stroke: currentColor; stroke-opacity: .24; }
  .area-label { font-size: 11px; font-weight: 700; fill: currentColor; }
  .node { text-anchor: middle; font-size: 11px; font-weight: 600; }
  .node rect, .node path {
    fill: var(--theme-hex-bg, Canvas);
    stroke: currentColor;
    stroke-opacity: .42;
  }
  .node.enabled rect, .node.enabled path { stroke-opacity: 1; }
  .node text { fill: currentColor; }
  .value { font-size: 10px; font-family: var(--code-font-family, monospace); }
  .register-heading { font-size: 8px; }
  .register-row { --effect-color: #1598c3; }
  .register-row.written { --effect-color: #e2a940; }
  .node .register-row rect { fill: color-mix(in srgb, var(--effect-color) 20%, var(--theme-hex-bg, Canvas)); stroke: var(--effect-color); stroke-opacity: 1; stroke-width: .65; }
  .register-name, .register-value { font: 700 7.2px var(--code-font-family, monospace); }
  .register-name { text-anchor: start; }
  .register-value { text-anchor: end; white-space: pre; }
  .changed { animation: reveal-value .3s .47s both; }
  @keyframes reveal-value { from { opacity: 0; } to { opacity: 1; } }
  @media (prefers-reduced-motion: reduce) { .changed { animation: none; } }
  .route { fill: none; stroke: currentColor; stroke-width: 1.5; opacity: .22; stroke-linejoin: round; }
  .route.lit { stroke-width: 2.6; opacity: 1; }
  .address { --bus-color: #d78a18; }
  .data { --bus-color: #1598c3; }
  .control { --bus-color: #ef607f; }
  .route.lit { stroke: var(--bus-color); }
  .packet rect { fill: var(--theme-hex-bg, Canvas); stroke: var(--bus-color); stroke-width: 1.2; }
  .packet text { font: 700 8px var(--code-font-family, monospace); text-anchor: middle; fill: currentColor; }
  @media (prefers-reduced-motion: reduce) { .packet { display: none; } }
</style>
