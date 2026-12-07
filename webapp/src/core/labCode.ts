/** C versions of lab examples, shown in place of the Terminal when the example is opened with ?example=. */
export const cEquivalent: Record<string, string> = {
  linear_search_NASM: `// Same program in C. goto keeps
// each line like the assembly.
// a=rsi  n=rdx  t=rdi  i=rcx
// return value in rax

long linear_search(long *a,
        unsigned long n, long t)
{
    unsigned long i = 0;
next:
    if (i >= n) goto not_found;
    if (a[i] == t) goto found;
    i = i + 1;
    goto next;
found:
    return i;
not_found:
    return -1;
}

long values[6] = {12, 7, 31, 4, 25, 9};
long target = 25;
long result = -1;

void _start(void)
{
    result = linear_search(
        values, 6, target);
done:
    exit(0);
}`,
};
