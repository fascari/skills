# The verify file

Write it in this shape. Fill the Result fields and the Report only when the run happens.

````markdown
> LOCAL ONLY. Connection details and real ids. Never paste into a ticket, wiki or pull request.

# Verify: <feature> <issue, if any>

Written <date>. State may have moved on: rerun the health checks before trusting a result.

## Setup

| Service | Start command | Health check |
|---|---|---|
| <name> | <command> | <url or command> |

- Auth: <the literal local value, or "none locally">
- State inspection: <database command, read API or snapshot endpoint>
- Local proof: <how each database and upstream host was confirmed local>

## Seed

<rows created, with the command that created each and the one that removes it, or "none">

## Scenarios

| Scenario | Covers | Description |
|---|---|---|
| S1 | <criterion> | <what it exercises> |

### S1: <description>

- Fixture: <the query that found it and the value used>
- Before: <state snapshot>
- Request: <the exact command, with the request id>
- Expected: <the state change and response>
- Result: <PASS or FAIL, with the redacted output>

## Report

| Scenario | Request id | Result | Detail |
|---|---|---|---|
| S1 | <id> | <PASS or FAIL> | <the assertion that failed> |

Overall: <PASS or FAIL>. Seeded rows removed: <yes, or what remains>.
````
