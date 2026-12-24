---
name: go-style
description: House preferences for Go code, each with a bad and a good example. Load when writing, editing or reviewing any .go file, for naming, comments, errors, logs, files, dependencies, tests and API contracts.
---

# Go style

`go-gates` fails what a command can decide. This page holds what it cannot, and a review blocks on each numbered preference.

1. **A name that reads as a query changes nothing.** A command may return what it produced.

   ```go
   func (s Store) NextNumber(ctx context.Context) (int, error)    // bad: inserts a row
   func (s Store) ReserveNumber(ctx context.Context) (int, error) // good
   ```

2. **Write no comments.** Keep one only when it gives a true reason the code cannot show, in at most two lines, and never in a test. Read `references/comments.md` before writing or keeping one.

   ```go
   // Hold is a book reserved by a member.                      (bad: describes the name)
   // Staff skip the limit, because they lend for the branch.   (good: a reason)
   ```

3. **Read `go doc` before the first use of an external symbol, and meet each precondition it states.** Read `references/api-contracts.md` for how.

   ```go
   resp, err := client.Do(req) // bad when nothing closes resp.Body, which the doc asks of the caller
   ```

4. **An error names the operation and its input,** a sentinel of your own included. A kit or infrastructure package returns the cause as it is, because only its caller knows the operation.

   ```go
   return Loan{}, ErrMemberBlocked                                          // bad in a domain
   return Loan{}, fmt.Errorf("lending to member %s: %w", id, ErrMemberBlocked) // good
   ```

5. **Not found, unreadable and undecodable are three answers.** The callee returns each one, and a caller that carries on matches the one it accepts.

   ```go
   if err != nil { // bad: a corrupt record looks absent
       return defaultFee, nil
   }
   if errors.Is(err, ErrNotFound) { // good: only absence has a default
       return defaultFee, nil
   }
   ```

6. **A log at the boundary lets a person diagnose, and holds no secret.**

   ```go
   logger.Error("reserve book", "reason", "storage")                 // bad: the cause is lost
   logger.Error("reserve book", "book", id, "status", code, "error", err) // good
   ```

7. **One role per file, and a type sits with its constructor and methods.** A type that serves several roles is several types.

   ```
   bad:  loan/loan.go holds Loan, the SQL store and the catalog client
   good: loan/loan.go, loan/store.go, and the client in its own package, catalog/client.go
   ```

8. **`main` only boots:** read config, call an importable composition function, serve.

   ```go
   mux.HandleFunc("POST /loans", checkout) // bad in main: no test can assemble it
   handler := server.New(cfg, logger)      // good
   ```

9. **Dependencies point inward, and a domain never imports another,** not even for one type or error. It declares the interface it needs, and the composition root connects them.

   ```go
   import "example.com/app/internal/member"                                // bad, in package loan
   type Members interface { CanBorrow(ctx context.Context, id string) (bool, error) } // good
   ```

10. **Each test fails against a plausible wrong implementation.** If a stub that returns the expected value passes, delete the test.

11. **The critical path is tested, including what is left behind when the second of two writes fails.**

12. **Compare the whole value,** returned or stored. Read a stored row back and compare it, since a count, one column or a map of ids to statuses misses a wrong write.

    ```go
    require.Equal(t, "BOOK001", got[0].BookID)               // bad: misses every other field
    require.Equal(t, []Loan{ActiveLoan()}, got)              // good
    ```

13. **Extract only what hides something.** The new interface is simpler than its body, as `codebase-design` explains.

    ```go
    func save(l Loan) error { // bad: a second name for one call
        return db.Create(l)
    }
    ```

14. **Group `const`, `var` and `type` declarations,** one block of each kind per file. The project wins when its lint config or its existing code keeps them loose.

    ```go
    type Loan struct { ... }   // bad: loose declarations one after the other
    type Store struct { ... }

    type (                     // good
        Loan struct { ... }

        Store struct { ... }
    )
    ```

## Rules with no check yet

- Receivers take 1 or 2 letters. A symbol does not repeat its package (`widget.New`), and a variable does not carry its type (`users`, not `userSlice`).
- Range over a named variable, never over a call.
- Name a literal the reader cannot decode at the call site, with a constant or a struct field.
- A function returns a concrete type. An exported struct embeds nothing.
- A numeric enum starts at one, or keeps zero for unknown.

Done when each preference was checked over the whole change and `go-gates` passes.

Sources: the [Google Go Style Guide](https://google.github.io/styleguide/go/), the [Uber Go Style Guide](https://github.com/uber-go/guide/blob/master/style.md) (Apache-2.0) and *A Philosophy of Software Design* by John Ousterhout.
