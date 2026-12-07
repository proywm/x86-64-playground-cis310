import type { Assemblers_key } from "./assemblers";

const syscall_gnu = `;#---------------------
;#  GNU Assembler file
;#  Syscall Hello World
;#---------------------
.intel_syntax noprefix
.global _start
.text
_start:

  ;# sys_write
  mov rax, 1
  mov rdi, 1
  lea rsi, hello_string
  mov rdx, 14
  syscall

  ;# sys_exit
  mov rax, 60
  xor rdi, rdi
  syscall

.data
hello_string:
        .asciz  "Hello, world!\\n"
`;

const syscall_fasm = `;---------------------
;  Flat Assembler file
;  Syscall Hello World
;---------------------
format ELF64 executable 3
segment readable executable
entry $

  ; sys_write
  mov	edx,msg_size
  lea	rsi,[msg]
  mov	edi,1
  mov	eax,1
  syscall
  
  ; sys_exit
  xor	edi,edi
  mov	eax,60
  syscall

segment readable writeable
msg db 'Hello 64-bit world!',0xA
msg_size = $-msg
`;

const syscall_nasm = `;---------------------
;  NASM Assembler file
;  Syscall Hello World
;---------------------
section .text
global _start

_start:
  ; sys_write
  mov rax, 1          ; syscall: write
  mov rdi, 1          ; fd: stdout
  lea rsi, [rel msg]  ; pointer to string
  mov rdx, msg_size   ; string length
  syscall

  ; sys_exit
  mov rax, 60         ; syscall: exit
  xor rdi, rdi        ; exit code 0
  syscall

section .data
msg db "Hello, world!", 0xA
msg_size equ $ - msg
`;

const functions_gnu = `;#---------------------
;#  GNU Assembler file
;#  Function calls demo
;#---------------------
.intel_syntax noprefix
.global _start
.text

_start:
  ;# Set up arguments for print function
  mov rdi, 1
  lea rsi, hello_string
  mov rdx, 14
  call print

  ;# Set up arguments for exit function
  xor rdi, rdi
  call exit

;# Print function
;# Arguments:
;#   rdi - File descriptor (1 for stdout)
;#   rsi - Pointer to the string to print
;#   rdx - Length of the string
;# Return:
;#   None
print:
  push rbp
  mov rbp, rsp
  mov rax, 1
  syscall
  pop rbp
  ret

;# Exit function
;# Arguments:
;#   rdi - Exit code
;# Return:
;#   None
exit:
  push rbp
  mov rbp, rsp
  mov rax, 60
  syscall
  pop rbp
  ret

.data
hello_string:
  .asciz "Hello, world!\\n"
  
`;

const functions_fasm = `;---------------------
;  Flat Assembler file
;  Function calls demo
;---------------------
format ELF64 executable 3
segment readable executable
entry $

_start:
  ; Set up arguments for print function
  mov rdi, 1
  lea rsi, [msg]
  mov rdx, msg_size
  call print

  ; Set up arguments for exit function
  xor rdi, rdi
  call exit

; Print function
; Arguments:
;   rdi - File descriptor (1 for stdout)
;   rsi - Pointer to the string to print
;   rdx - Length of the string
; Return:
;   None
print:
  push rbp
  mov rbp, rsp
  mov rax, 1
  syscall
  pop rbp
  ret

; Exit function
; Arguments:
;   rdi - Exit code
; Return:
;   None
exit:
  push rbp
  mov rbp, rsp
  mov rax, 60
  syscall
  pop rbp
  ret


segment readable writeable
msg db 'Hello 64-bit world!',0xA
msg_size = $-msg

`;

const functions_nasm = `;---------------------
;  NASM Assembler file
;  Function calls demo
;---------------------
section .text
global _start

_start:
  ; Set up arguments for print function
  mov rdi, 1
  lea rsi, [rel msg]
  mov rdx, msg_size
  call print

  ; Set up arguments for exit function
  xor rdi, rdi
  call exit

; Print function
; Arguments:
;   rdi - File descriptor (1 for stdout)
;   rsi - Pointer to the string to print
;   rdx - Length of the string
; Return:
;   None
print:
  push rbp
  mov rbp, rsp
  mov rax, 1
  syscall
  pop rbp
  ret

; Exit function
; Arguments:
;   rdi - Exit code
; Return:
;   None
exit:
  push rbp
  mov rbp, rsp
  mov rax, 60
  syscall
  pop rbp
  ret

section .data
msg db "Hello, world!", 0xA
msg_size equ $ - msg
`;

const array_sum_nasm = `bits 64
global _start

section .data
values: dq 5, 3, 7
count equ ($ - values) / 8
total: dq 0

section .text
_start:
    lea rsi, [rel values]   ; Base address
    mov rcx, 0              ; Index
    mov rax, 0              ; Running sum
again:
    cmp rcx, count
    jae save
    add rax, [rsi + rcx*8]
    inc rcx
    jmp again
save:
    mov [rel total], rax
done:
    mov eax, 60
    mov edi, 0
    syscall
`;

const linear_search_nasm = `bits 64
global _start

section .data
values: dq 12, 7, 31, 4, 25, 9
count equ ($ - values) / 8
target: dq 25
result: dq -1               ; Index of target, or -1 if absent

section .text
_start:
    lea rsi, [rel values]   ; Base address of the array
    mov rdx, count          ; Number of elements
    mov rdi, [rel target]   ; Value to find
    call linear_search      ; Index comes back in rax
    mov [rel result], rax
done:
    mov eax, 60
    mov edi, 0
    syscall

; linear_search: rsi = array, rdx = count, rdi = target
; returns rax = index of target, or -1
linear_search:
    mov rcx, 0              ; Index
next:
    cmp rcx, rdx
    jae not_found
    cmp [rsi + rcx*8], rdi
    je found
    inc rcx
    jmp next
found:
    mov rax, rcx
    ret
not_found:
    mov rax, -1
    ret
`;

export interface Snippet {
	id: string;
	display_name: string;
	description: string;
	mode: Assemblers_key;
	editorContent: string;
}

export const snippets: Record<string, Snippet> = {
	linear_search_NASM: {
		id: "linear_search_NASM",
		display_name: "Linear search (NASM)",
		description: "Search an array of 64-bit integers for a target value and store its index, or -1 if it is absent.",
		mode: "NASM_trunk",
		editorContent: linear_search_nasm,
	},
	array_sum_NASM: {
		id: "array_sum_NASM",
		display_name: "Array sum (NASM)",
		description: "Add three 64-bit integers and store the running sum's final value in memory.",
		mode: "NASM_trunk",
		editorContent: array_sum_nasm,
	},
	syscall_GNU: {
		id: "syscall_GNU",
		display_name: "Syscall (GNU as)",
		description:
			"A simple program that prints Hello World using raw syscalls, then quits. written for the Gnu Assembler, using the Intel syntax flavour",
		mode: "GNU_trunk",
		editorContent: syscall_gnu,
	},
	syscall_FASM: {
		id: "syscall_FASM",
		display_name: "Syscall (Fasm)",
		description:
			"A simple program that prints Hello World using raw syscalls, then quits. written for the Flat Assembler",
		mode: "FASM_trunk",
		editorContent: syscall_fasm,
	},
	syscall_NASM: {
		id: "syscall_NASM",
		display_name: "Syscall (NASM)",
		description:
			"A simple program that prints Hello World using raw syscalls, then quits. written for the Netwide Assembler (NASM)",
		mode: "NASM_trunk",
		editorContent: syscall_nasm,
	},
	functions_GNU: {
		id: "functions_GNU",
		display_name: "Functions (GNU as)",
		description:
			"Hello world using function calls. written for the Gnu Assembler, using the Intel syntax flavour",
		mode: "GNU_trunk",
		editorContent: functions_gnu,
	},
	functions_FASM: {
		id: "functions_FASM",
		display_name: "Functions (Fasm)",
		description:
			"Hello world using function calls. written for the Flat Assembler",
		mode: "FASM_trunk",
		editorContent: functions_fasm,
	},
	functions_NASM: {
		id: "functions_NASM",
		display_name: "Functions (NASM)",
		description:
			"Hello world using function calls. written for the Netwide Assembler (NASM)",
		mode: "NASM_trunk",
		editorContent: functions_nasm,
	},
} as const;

export const default_snippet: keyof typeof snippets = "syscall_FASM";
