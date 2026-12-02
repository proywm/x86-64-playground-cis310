# X86-64 Playground frontend

This folder contains all the code required to build a run the x86-64-playground webapp.
It's a regular Svelte + Vite + Typescript webapp.

The magic that powers the webapp is the WASM bundle 
stored in `webapp/assets/blinkenlib.wasm`, which contains 
the compiled Blink engine. Since the compiled file 
is stored in git, you can work on the web app without worrying about 
extra compilation steps, GNU autotools, or other spooky tools.

If you want to understand or modify the low-level behaviour of the emulator, you will need to get your hands on the blink library, and recompile it. 
This will result in a new file that will override the existing file in
`webapp/assets/blinkenlib.wasm`.

You can read more about that in the main [README](../README.md) for this project.

## Getting started

First, make sure you have the latest version of Node and NPM installed. The recommended way to get
both of them is via [nvm](https://github.com/nvm-sh/nvm)

Install the dependencies:

`npm ci`

Then run the project in development mode:

`npm run dev`

The website will be availabe at http://localhost:5173

## Classroom debugger

- **Stack** starts at the current RSP. **Code** starts at the current RIP.
- **Data** starts at the first writable ELF load segment. For typical NASM exercises this contains globals from `section .data`. The bytes reflect changes made by the running program.
- Use the hexadecimal address field to inspect a specific address, and the arrows to move by a page of displayed bytes. Reselect a memory region to follow its default address again. Unmapped bytes appear as `??`.
- Click the circle beside an instruction in **Disassembly** to set or remove a breakpoint. **continue** stops before that instruction executes. Use **stepi** to execute it or **continue** to resume. Assembling or loading a new program clears breakpoints.
- With breakpoints set, the debugger runs in short batches and yields to the browser. It pauses after 100,000 instructions if no breakpoint is reached. Continue again to run farther.

### Execution cycle

Open **Execution cycle** above the disassembly after compiling a program.
**Step phase** previews the bytes at RIP in Fetch, reveals the decoded instruction
in Decode, and runs one emulator instruction in Execute. **Step instruction**
runs all three phases at once. The diagram highlights address, data, and control paths and shows actual register and flag changes
and compares the first 64 bytes of the writable data segment before and after the
instruction. Use **Memory** to inspect other addresses.

Fetch and Decode are teaching views built from the loaded program and
disassembly. Execute uses Blink's normal single-instruction step. Execute paths
are schematic and based on the decoded instruction. The data paths cover
common MOV and ALU instructions with explicit memory operands.

## Recommended IDE Setup

[VS Code](https://code.visualstudio.com/) + [Svelte](https://marketplace.visualstudio.com/items?itemName=svelte.svelte-vscode).

