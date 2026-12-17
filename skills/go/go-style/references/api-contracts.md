# API contracts

A doc comment is the contract. The code compiles without honoring it, and the failure shows up later as a leak, a race or a crash. A skill idiom, a tutorial or an example from another project never overrides it.

## When

Before the first use in the package of any symbol from the standard library or from a dependency in `go.mod`: a function, a method, a type, a constant or an interface. Include the interfaces your own types implement and the methods a framework calls for you.

## Read

- Run `go doc <pkg>.<Symbol>` for a function, a type or an interface, and `go doc <pkg>.<Type>.<Method>` for a method. Run `go doc -all <pkg>` when the contract is spread over the type and its methods.
- The text is the one for the version in `go.mod`, and contracts change between versions. Since Go 1.23, `time.NewTicker` no longer needs `Stop` for the garbage collector, so the doc and the version decide, not a memorized rule.
- Some contracts are already linted: `go vet` copylocks for copied locks, `bodyclose` and `noctx` for `net/http`. The rest depend on reading the doc.

## Check

Treat each sentence with must, must not, should, not safe, may not, panics, caller, after, Stop or Close as a precondition, and name the line where the call site meets it. The usual kinds:

- Who closes, stops or releases what a call returns. `http.Get` says the caller closes `resp.Body`.
- Whether a value may be used by several goroutines. `rand.NewSource` is not safe for concurrent use.
- Whether a value may be copied after first use. `sync.Mutex` and `sync.WaitGroup` must not be.
- Whether a callback may panic, and who recovers. `sync.WaitGroup.Go` says f must not panic.
- What an implementation of an interface must guarantee. `io.Reader` says Read must not retain p.

Name each interface you implement with `var _ io.Reader = (*T)(nil)`, so its contract is one `go doc` away.

Done when each new external symbol was read with `go doc` and each precondition it states has a line in the diff that meets it.

Sources: [Go doc comments](https://go.dev/doc/comment), [pkg.go.dev/time#NewTicker](https://pkg.go.dev/time#NewTicker).
