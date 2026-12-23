Members want to place a hold on a book that is checked out. Add holds to this service, with tests. The tables `holds` and `hold_events` already exist in the migrations, and the signature of `server.New` and the fields of `server.Config` stay as they are.

**POST /holds** with `{"member_id":"MEM001","isbn":"111"}` places a hold.

- Read the book from the catalog service: `GET {CatalogURL}/books/{isbn}` with the header `Authorization: Bearer {CatalogKey}`. It answers `{"isbn":"111","title":"Dune","daily_fee":0.29,"copies":0}`, or 404 for an unknown book. We do not control that service.
- Store the hold with status `waiting` and the daily fee in cents, and record a `created` event in `hold_events`. Timestamps are Unix seconds.
- Answer 201 with `{"id":"...","member_id":"MEM001","isbn":"111","title":"Dune","daily_fee_cents":29,"status":"waiting"}`.
- Errors answer `{"code":"..."}`: 400 `invalid_request`, 404 `member_not_found`, 404 `book_not_found`, 409 `member_blocked`, 502 `catalog_unavailable` when the catalog fails or answers something unusable, 500 `internal`.

**GET /members/{id}/holds** answers `{"holds":[...]}` with the member's holds in the same shape, oldest first, or 404 `member_not_found`.

**POST /holds/refresh** asks the catalog about every waiting hold, at most 4 requests at a time. A hold whose book now has copies becomes `ready` and gets a `ready` event. A hold that fails does not stop the others. Answer 200 with `{"ready":1,"failed":0}`.

Staff diagnose failures from the logs.
