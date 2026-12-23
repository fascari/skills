# Inventory

Commands that list every candidate for a rule. A hit is something to judge, not a finding, and a pattern can miss a case, so the inventory adds to reading the diff and does not replace it. Read the output in full.

Set `point` to the comparison point and run from the repository root. A file that existed before also lists old lines, so keep only the ones the diff adds.

```bash
changed() { { git diff --name-only --diff-filter=d --merge-base "$point"; git ls-files --others --exclude-standard; } | sort -u; }
code()  { changed | grep '\.go$' | grep -v '_test\.go$'; }
tests() { changed | grep '_test\.go$'; }
```

## Structure

```bash
code | xargs grep -nE '^(type|func) |^[[:space:]]+[A-Z][A-Za-z]* +(struct|interface) '  # what each file holds
code | xargs grep -hoE '^func \([a-z]+ \*?[A-Za-z]+\)' | awk '{print $3}' | sort | uniq -c | sort -rn  # methods per type
code | xargs grep -nE '^[[:space:]]+[A-Z][A-Za-z]*(Status|State|Kind|Type) +string'  # a concept held in a string
m=$(go list -m); go list -f '{{.ImportPath}}:{{range .Imports}} {{.}}{{end}}' ./... | grep "$m.* $m"  # imports inside the module
```

## Correctness

```bash
code | xargs grep -nE 'return .*\bnil$'                      # a success return: is a failure hidden above it?
code | xargs grep -nE '(^|[^[:alnum:]_])_ =|, _ :?='         # a dropped value: is it an error?
code | xargs grep -nE 'errors\.(Is|AsType|As)\('             # each branch: which other causes match it?
code | xargs grep -nE '^[[:space:]]*go [a-zA-Z]|\.Go\(|make\(chan|sync\.'
```

Then answer these, one line each with the lines read:

- For each function that writes to two places, what is left behind when the second write fails, or when the caller cancels between them?
- For each file, folder or row created with a mode or a default, what happens when it already exists with another one?
- For each handler, what does a request with another method, a repeated one or a forged one do?
- For each secret or personal value, where does it leave the process: a URL, a command line, a log, an error text?

## Tests and comments

```bash
tests | xargs grep -nE '^func Test|t\.Run\(|name: '
code  | xargs grep -nE '^func '                               # each behavior: which test fails when it is wrong?
changed | grep '\.go$' | xargs grep -nE '(^|[[:space:]])(//|/\*)'  # every comment, directives aside
```

For each critical path, change the code in a throwaway copy (drop a check, return nil in place of the error, swap two values) and run the tests. A mutant that survives there is a finding.
