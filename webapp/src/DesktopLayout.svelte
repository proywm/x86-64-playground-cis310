<script lang="ts">
import { PaneGroup, Pane, PaneResizer, type PaneGroupAPI } from "paneforge";
import Hexdump from './components/Hexdump.svelte';
import Editor from './components/Editor.svelte';
import Registers from './components/Registers.svelte';
import Disassembler from './components/Disassembler.svelte';
import Terminal from './components/Terminal.svelte';
import Controls from './components/Controls.svelte';
import CEquivalent from './components/CEquivalent.svelte';
import { cEquivalent } from './core/labCode';
import { labExample } from './core/labParams';

const cCode = labExample ? cEquivalent[labExample] : undefined;

let disassembler: Disassembler;
let paneGroup: PaneGroupAPI;
let cycleOpen = false;
let cycleStepping = false;
let previousLayout: number[] | null = null;

$: if (paneGroup) resizeForCycle(cycleOpen);

function resizeForCycle(open: boolean) {
  if (open && previousLayout === null) {
    const layout = paneGroup.getLayout();
    if (layout.length !== 3) return;
    previousLayout = layout;
    paneGroup.setLayout([22, 52, 26]);
  } else if (!open && previousLayout !== null) {
    paneGroup.setLayout(previousLayout);
    previousLayout = null;
  }
}
</script>


<PaneGroup bind:paneGroup direction="horizontal" class="pf__panegroup pf__panegroup--horizontal">

	<Pane defaultSize={28} class="pf__pane pf__pane--h100">
		<PaneGroup direction="vertical" class="pf__panegroup pf__panegroup--vertical">
			<Pane defaultSize={cCode ? 52 : 72} class="pf__pane">
		<div class="pane">

          <Controls mobile={false} showEditor={true} {cycleOpen} {cycleStepping} onStep={() => disassembler.step()} />
          <div class="pane__content">
            <Editor />
          </div>
		</div>
			</Pane>
			<PaneResizer class="pf__resizer pf__resizer--horizontal" />
			<Pane defaultSize={cCode ? 48 : 28} class="pf__pane">
        <div class="pane">
          <div class="pane__bar">
            <p>{cCode ? 'C equivalent (goto version)' : 'Terminal'}</p>
          </div>
          <div class="pane__content">
            {#if cCode}<CEquivalent code={cCode} />{:else}<Terminal/>{/if}
          </div>
        </div>
			</Pane>
		</PaneGroup>
	</Pane>

	<PaneResizer class="pf__resizer pf__resizer--vertical" />
	<Pane defaultSize={37} class="pf__pane pf__pane--h100">
		<div class="pane">
          <div class="pane__bar">
            <p>Disassembly</p>
          </div>
          <div class="pane__content">
            <Disassembler bind:this={disassembler} bind:showCycle={cycleOpen} bind:cycleStepping />
          </div>
		</div>
	</Pane>

	<PaneResizer class="pf__resizer pf__resizer--vertical" />
	<Pane defaultSize={35} class="pf__pane pf__pane--h100">
		<PaneGroup direction="vertical" class="pf__panegroup pf__panegroup--vertical">
			<Pane defaultSize={50} class="pf__pane">
        <div class="pane">
          <div class="pane__bar">
            <p>Registers</p>
          </div>
          <div class="pane__content">
            <Registers />
          </div>
				</div>
			</Pane>
			<PaneResizer class="pf__resizer pf__resizer--horizontal" />
			<Pane defaultSize={50} class="pf__pane">
        <div class="pane">
          <div class="pane__bar">
            <p>Memory</p>
          </div>
          <div class="pane__content">
            <Hexdump />
          </div>
        </div>
			</Pane>
		</PaneGroup>
	</Pane>
</PaneGroup>

<style>
  .pane{
    display: flex; 
    justify-content: center; 
    flex-direction:column;
    align-items: stretch;
    height: 100%; 
    /* border: 1px solid var(--theme-panel-border); */
  }
  .pane__bar{
    height: 2rem;
    flex-shrink: 0;

    padding-left: 1rem;
    background-color: var(--theme-panel-controls-bg);
    border-bottom: 1px solid var(--theme-panel-border);
    width: 100%;
    display: flex;
  }
  .pane__bar p{
    font-size: 1.1rem;
    margin: 0;
  }

  .pane__content{
    overflow: auto; 
    height: 100%;
    /*this is cool the first time you see it, then super annoying */
    /* scroll-behavior: smooth; */
  }

</style>

