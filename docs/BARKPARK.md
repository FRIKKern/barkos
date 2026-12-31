# The doors into Barkpark

```
the desk ── store ── line ──┬─ GET  query     everything, once
                            ├─ GET  listen    what changes, for as long as the page is open
                            └─ POST mutate    what a person does
```

Read from Barkpark at `b40239d92c0893021a74c691e4fcf125dd43c7a4`. What reading couldn't settle, running it did: that is at the end.

Short paths: `W/` = `api/lib/barkpark_web/`, `B/` = `api/lib/barkpark/`, `R:` = `W/router.ex:`. `S` = `/w/kelvin/p/default`. The dataset is `production`.

## Before sign-in

`npm run trial` opens your own Barkpark without an end date. For a [server on loan](../tools/barkpark/README.md#if-you-lend-the-server), `tools/serve.js` checks `UNTIL` before it listens and writes it beside the Barkpark address in the page. Neither comes from the URL. The browser checks its clock at sign-in and each time the page is loaded. Barkpark itself receives no deadline and keeps its data.

## Every door

| Door | Sent | Back | Who | Read at |
|---|---|---|---|---|
| **Sign in** `POST /v1/auth/login` | `{email, password}` | 201 `{token, user: {id, email}}` | all. 401 `invalid_credentials`, 401 `mfa_required` | R:2411, `W/controllers/auth_controller.ex:93`, `W/session_issuer.ex:81` |
| **Who am I** `GET /v1/auth/me` | | `{user: {id, email, display_name, …}}` | signed in | R:2489, `auth_controller.ex:290` |
| **Sign out** `DELETE /v1/auth/logout` | | `{ok, revoked}` | signed in | R:2490, `auth_controller.ex:740` |
| **List** `GET S/v1/data/query/production/<type>` | `perspective=published&limit=1000&offset=…` | `{result: {documents, hasMore, …}}`; 1000 is the most | member | R:3830, `W/controllers/query_controller.ex:293` |
| **Read one** `GET S/v1/data/doc/production/<type>/<id>` | | `{result: doc}`, 404 `not_found` | member | R:3831, `query_controller.ex:1110` |
| **Save** `POST S/v1/data/mutate/production` | `{mutations: […]}`, header `Idempotency-Key` | `{transactionId, results: [{id, operation, document}]}` | member with write | R:4027, `W/controllers/mutate_controller.ex:35` |
| **Changes** `GET S/v1/data/listen/production` | `perspective=published&types=…`, header `Last-Event-ID` | an open stream, see below | member | R:3972, `W/controllers/listen_controller.ex:11` |
| **Search** `GET S/v1/search/production` | `q`, `surfaces=documents`, `view=brief`, `disableSearchIntel=1` | `{results: {documents: {hits, total}}}` | member | R:3725, `W/controllers/federated_search_controller.ex:29`, `W/search_intel.ex:135` |
| **History** `GET S/v1/data/history/production/<type>/<id>`, `…/revision/production/<rev id>` | `limit`, `offset` or `sinceRev` | versions of one document | member | R:3966, R:3969, `W/controllers/history_controller.ex:24`, `:149` |
| **As it was** `GET S/v2021-10-21/data/history/production/documents/<id>,<id>…` | `time`; 100 ids are the most | `{documents}`, without those that weren't there, and without `title` where it is `null`: the list says `null` there | member | run once, 30 December 2026. That run was red, by a rule in our own check that didn't know `null`. The limit of 100 and the missing `title` are only read in the code: `W/controllers/history_controller.ex:166`, `:271` |
| **Pictures** `GET S/v1/media/production` | `limit`, `offset` | what is there | member | R:4275, `W/controllers/v1/media_controller.ex:313` |
| **Add one** `POST S/v1/media/production/upload` | multipart `file`, `title`, `altText` | 201, or 200 if the same bytes are there | member with write | R:4313, `media_controller.ex:503` |
| **See one** `GET S/media/renditions/<id>/<size>`, `S/media/files/<path>` | | the picture | by its own visibility | R:3917, R:3916, `W/controllers/media_controller.ex:844`, `:304` |

History of one document, and pictures, have no code of ours yet.

**As it was** goes by the id alone. A page and its file have the same id, and then only the one that was saved last is told of. We can't tell how the other stood. So when the one that is changed today isn't the one that was saved last before, the line begins where it can tell of both: at the latest after the last change to them.

### What looking back can't see
The past is shown only if the changes, played from where the line begins, come to exactly what is there now (`src/then/past.js`). That is midnight, or right after another tool has written: then the clock says "As it was at 14:20" where it otherwise says "As the day began" (`began.js`, `open.js`). We only know when each thing was last saved. So if we have changed the same thing after the other tool did, the line begins after us.

When something is gone that we knew stood there today, the clock is only a clock until the next day. Nobody says when it was deleted, so there is no moment to begin at.

Two things done with other tools are not seen:
- a value that is changed and put back exactly as it was, in a thing we have a change for that day, before or after. Of such a thing only what it holds is compared. A number we only count up or down can also be put back after more changes of ours. What nobody has a change for must still be the very version it was, so there it is noticed.
- a thing that is deleted before Barkpark has told of it that day, also while the desk stood open. It isn't in the past either, though it stood there. Barkpark is asked when the hand first comes to the clock that day, and again if it didn't answer, or if something saved earlier is heard of only afterwards. When something it has told of is deleted, that is noticed, also if it doesn't answer the next time.

## Who
- The token goes in `Authorization: Bearer …` on every call (`W/plugs/optional_session_token.ex:182`). A member may read, write and publish (`B/tenancy/role_permission.ex:20`). A bearer needs no `x-requested-with` (`W/plugs/require_bearer_or_session_token.ex:120`).
- **The page has another address than Barkpark, so every call is cross-origin.** `BARKPARK_ALWAYS_ALLOWED_ORIGINS` opens all doors for one address (`api/config/runtime.exs:1629`, `W/plugs/dataset_cors.ex:198`). `BARKPARK_EXTRA_ORIGINS` opens only websockets (`runtime.exs:1620`, `:1639`), and we use none.
- What a page may send is a fixed list (`dataset_cors.ex:30`). `authorization`, `idempotency-key` and `last-event-id` are on it. `x-bp-search-disable` is not; hence `disableSearchIntel=1`.
- Cookies don't travel (`dataset_cors.ex:137` sends no permission for it). So **a private picture can't stand in an `<img src>`**: fetch it with the token and show the blob.
- Per person and minute: 300 reads (`api/config/config.exs:140`), 180 saves (`W/plugs/rate_limit.ex:404`). Beyond that 429 with `Retry-After`. At most 20 open streams per sign-in and address, and 100 in all (`listen_controller.ex:40`).

## Saving
A move is one request, saved whole or not at all:

```json
{ "mutations": [
  { "create": { "_type": "osChange", "_id": "<id of the change>", "title": "Move 1,700 units", "by": "…", "undoes": "", "edits": "…" } },
  { "patch": { "type": "osMarket", "id": "GB", "inc": { "stock": 1700 } } },
  { "patch": { "type": "osTask", "id": "decide", "set": { "state": "done" }, "ifRevisionID": "<the version the person saw>", "fence": "fields" } } ] }
```

- **Counting** is `inc`, added to what is there (`B/content/mutations.ex:2260`). Two people can do it at once.
- **A value** carries the version it was made from. `fence: "fields"` lets it through if *those fields* are as they were then, whatever else has changed (`mutations.ex:2391`, `B/content/mutations/field_fence.ex:32`). If not: 422 `field_conflict`, with the fields, the version now, and which mutation. We then read the document and show both sides.
- **Never below zero** is `validation: {min: 0}` on the type (`B/content/validation.ex:1689`): 422 `validation_failed`.

### Sent twice, saved once
Two mechanisms of Barkpark's own. Nothing is invented by us.

1. **`Idempotency-Key`**, `W/plugs/idempotency.ex:138` and on. The same person, key and body gets the first answer again, for 24 hours (`B/idempotency.ex:75`). Still busy with it: 409 `idempotency_key_in_use`, and we wait. *A refusal is remembered too* (`idempotency.ex:260`), and the same key with another body is refused. So the key is the change's id, the round, and a sum of the body.
2. **`create` refuses an id that is there**: 409 `conflict` (`mutations.ex:542`, `B/content/errors.ex:1125`). The change is itself a document with an id made in the browser, first in the list. It holds for ever, and through a reload.

Before we believe a refusal, we ask whether the change is there.

What waited through a reload has nobody left to tell when it is refused. It stays in the browser, no longer to be sent, and `store.refused` tells what the person did beside what is there now, until somebody has seen it. The same goes for what is refused while they are there: if they load the page again before they have answered, it is told then.

## The stream
```
welcome           id: the newest there is · eventLogId: which log
mutation          id · type · documentId · rev · mutation · result: the document
replay-finished   lastEventId
unauthorized, overloaded, retire: the stream ends
```
Five traps, all with tests:
1. **Each document comes alone**, and nothing says that three of them are one move. The change comes first and names the others; `gather.js` waits for them.
2. **`result` is the document as it is now**, not as it was at that event (`listen_controller.ex:1088`). It may already hold half of the next change.
3. **The welcome's `id` is not our place** (`:319`). Taken as one, a break during replay loses what we missed.
4. **A deleted document comes with its last contents** (`:1108`). Only `mutation: "delete"` tells.
5. **Live numbers needn't come in order.** We go on from the last `replay-finished`, or from a live number that was at least 10 s old when the line broke. While everything is being fetched, the place stands still: what comes meanwhile is only held back, and goes if the line breaks.

A sign-in that ends is noticed within about two seconds (`:799`). Silence is broken every 30 s (`:687`). We don't wait for that: after 6 s without a word we ask `/v1/auth/me`, and if nobody answers within 4 s the desk says it is offline. After 45 s of silence the stream is opened again, whoever answers elsewhere.

## Who is here
Nothing tells the desk yet who else has it open on a Barkpark, so it draws no faces there, and says nothing about it. What others change comes all the same.

## The shape of the content
- **One document per thing**, as on the desk: a market, a task. Two people in two markets never meet, and a list is one call.
- **What was done is a document too.** The other browser can say what happened, and a change sent twice counts once. Undo of a change to a market or task survives a reload. Undo of writing on a page lasts only until the reload.
- **Nobody can shut the door for the others.** Any member can write to these types with other tools. What lacks something is shown with what it has, or left out if it can't be used (`usable.js`), and so is a change that can't be read.
- **A page somebody makes** is an `osPage` and an `osFile`, created in one change by an ordinary member. The paragraphs wait until that change is saved. After a reload, the tab looks for drafts kept for this account and resumes saving them even if the page stays closed. It needs no type and no field that `tools/barkpark/types.json` doesn’t have. Tried only on the stand-in in `test/store/`.
- **A task somebody writes** is an `osTask`, created by an ordinary member, and needs no new field. Nothing is deleted when it is taken back: `who`, `state` and `order` are set to `null`. The title stays there, since Barkpark puts the old one back when a title is `null` (`mutations.ex:1267`), so we read such a task as empty (`takenBack` in `usable.js`). Other tools still find the old title. A task that another tool makes with only a title has nobody it is for. Such a one has never been shown on the desk, and isn’t now; it comes as soon as `who` is set. Barkpark has room for 255 letters in a title (`B/content/document.ex:170`), and the desk asks for no more. Tried only on the stand-in in `test/store/`.
- **`os` in front of every type** (`osMarket`). Barkpark's own `task` has rules about claiming, and its `page` belongs to Agility. `status` is called `status_` there, because Barkpark means "published or not" by it.
- **Live** (`live_edit`, `B/content/live_edit.ex:72`): a save is there for all at once, with no draft and no approval. **Private**: a type that says nothing is open to everybody (`B/content/schema_definition.ex:11`).
- It is made from `src/store/kelvin.js` by `tools/barkpark/make-content.js`.

## What running it showed
On a real Barkpark at that version, on 26 December 2026, through a tunnel. `node test/store/real.js` runs the whole contract there: 45 of 45.

1. **An ordinary member saves** to a live, private type, and nobody is asked to approve it.
2. **A change arrives whole** in the other browser, about 100 ms after it was made.
3. **`fence: "fields"` finds the version from before.** Two people change different things in one document, and both stay.
4. **All 37 documents come back exactly as sent**, and those without a title stay without.
5. **`min: 0` stops a live `inc`, but only when Barkpark is told to enforce its types**: `BARKPARK_SCHEMA_ENFORCE_DATASETS=production`, which `tools/barkpark/enforce.sh` sets. Without it Barkpark warns and saves all the same.
6. **The questions a browser asks beforehand** get through for all our headers, the stream too. Asked by our tests as a browser would, not yet by a browser.
7. **Search finds our private types** for a member, by the words in a title and inside the text.
8. **A line that goes silent** was noticed after 8 seconds, and was live again 8 seconds after it came back. We silenced it at our end; the tunnel itself has not been cut.

Not tried: how it holds with many people, and a stream that is open for days.
