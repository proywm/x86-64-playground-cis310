<script lang="ts">
export let phase: 'ready' | 'fetch' | 'decode' | 'execute';
export let address = '';
export let read = false;
export let write = false;
export let alu = false;

$: fetching = phase === 'fetch';
$: decoding = phase === 'decode';
$: executing = phase === 'execute';
</script>

<svg class="datapath" viewBox="0 0 330 218" role="img" aria-label="Teaching datapath with RIP, instruction bytes, decoder, register file, ALU, code memory, and data memory">
  <defs>
    <marker id="cycle-arrow" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto">
      <path d="M0 0 L5 2.5 L0 5 Z" fill="context-stroke" />
    </marker>
  </defs>

  <rect class="area" x="3" y="4" width="206" height="208" rx="12" />
  <text class="area-label" x="15" y="21">CPU</text>
  <rect class="area" x="240" y="4" width="87" height="208" rx="12" />
  <text class="area-label" x="249" y="21">Memory</text>

  <path data-route="fetch-address" class="route address" class:lit={fetching}
    d="M109 43 H247" marker-end="url(#cycle-arrow)" />
  <path data-route="fetch-bytes" class="route data" class:lit={fetching}
    d="M247 68 H214 V88 H109" marker-end="url(#cycle-arrow)" />
  <path data-route="decode" class="route data" class:lit={decoding}
    d="M64 104 V126" marker-end="url(#cycle-arrow)" />
  <path data-route="register-control" class="route control" class:lit={executing}
    d="M109 141 H160 V157" marker-end="url(#cycle-arrow)" />
  <path data-route="alu-control" class="route control" class:lit={executing && alu}
    d="M64 154 V174" marker-end="url(#cycle-arrow)" />
  <path data-route="alu-input" class="route data" class:lit={executing && alu}
    d="M119 182 H106" marker-end="url(#cycle-arrow)" />
  <path data-route="alu-result" class="route data" class:lit={executing && alu}
    d="M106 197 H119" marker-end="url(#cycle-arrow)" />
  <path data-route="data-address" class="route address" class:lit={executing && (read || write)}
    d="M180 157 V108 H284 V132" marker-end="url(#cycle-arrow)" />
  <path data-route="read" class="route data" class:lit={executing && read}
    d="M247 144 H223 V170 H200" marker-end="url(#cycle-arrow)" />
  <path data-route="write" class="route data" class:lit={executing && write}
    d="M200 185 H225 V157 H247" marker-end="url(#cycle-arrow)" />
  <path data-route="memory-control" class="route control" class:lit={executing && (read || write)}
    d="M18 148 H11 V205 H272 V167" marker-end="url(#cycle-arrow)" />

  <g class="node" class:enabled={fetching}>
    <rect x="18" y="29" width="91" height="33" rx="5" />
    <text x="64" y="42">RIP</text>
    <text class="value" x="64" y="55">{address || '—'}</text>
  </g>
  <g class="node" class:enabled={fetching || decoding}>
    <rect x="18" y="73" width="91" height="31" rx="5" />
    <text x="64" y="87">Instruction</text>
    <text x="64" y="99">bytes</text>
  </g>
  <g class="node" class:enabled={decoding || executing}>
    <rect x="18" y="126" width="91" height="28" rx="5" />
    <text x="64" y="144">Decoder</text>
  </g>
  <g class="node" class:enabled={executing && alu}>
    <path d="M22 174 H106 L96 202 H32 Z" />
    <text x="64" y="193">ALU</text>
  </g>
  <g class="node" class:enabled={executing}>
    <rect x="119" y="157" width="81" height="45" rx="5" />
    <text x="159" y="177">Register</text>
    <text x="159" y="190">file</text>
  </g>
  <g class="node" class:enabled={fetching}>
    <rect x="247" y="32" width="73" height="47" rx="5" />
    <text x="283" y="51">Code</text>
    <text x="283" y="64">memory</text>
  </g>
  <g class="node" class:enabled={executing && (read || write)}>
    <rect x="247" y="132" width="73" height="35" rx="5" />
    <text x="283" y="147">Data</text>
    <text x="283" y="160">memory</text>
  </g>
</svg>

<style>
  .datapath {
    display: block;
    width: 100%;
    max-width: 37rem;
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
  .route { fill: none; stroke: currentColor; stroke-width: 1.5; opacity: .22; stroke-linejoin: round; }
  .route.lit { stroke-width: 2.6; opacity: 1; }
  .route.address.lit { stroke: #d78a18; }
  .route.data.lit { stroke: #1598c3; }
  .route.control.lit { stroke: #ef607f; }
</style>
