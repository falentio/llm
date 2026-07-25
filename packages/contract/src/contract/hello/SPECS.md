---
resource: hello
status: implemented
version: 1.0.0
updated: 2026-07-24
---

# Hello Resource

## 1. Overview & Lifecycle

**Audience:** Both

The `hello` resource represents personalized greeting messages. Each greeting carries a `name` (who it's for) and a `message` (the greeting text). Greetings are publicly readable but mutable only by authenticated users.

This resource has no lifecycle — greetings are either present or deleted. There is no update procedure; a greeting is immutable after creation. Deletion is idempotent and does not soft-delete.

## 2. Base Schema

**Audience:** Both

### Server-Generated Fields

| Field       | Description                                           |
| ----------- | ----------------------------------------------------- |
| `id`        | Assigned by the server on create (nanoid). Immutable. |
| `createdAt` | Set by the server on create. Immutable.               |

### Field Reference

| Field       | Schema        | Constraints                      | Description        |
| ----------- | ------------- | -------------------------------- | ------------------ |
| `id`        | `nanoid`      | 21 chars, A-Za-z0-9_-, immutable | Unique identifier  |
| `name`      | `string256`   | max 256 chars                    | Recipient name     |
| `message`   | `string256`   | max 256 chars                    | Greeting text      |
| `createdAt` | `coercedDate` | immutable                        | Creation timestamp |

### Shared Primitives Used

| Primitive     | Input                                       | Output |
| ------------- | ------------------------------------------- | ------ |
| `nanoid`      | string                                      | string |
| `string256`   | string                                      | string |
| `coercedDate` | Date / number (unix ms) / string (ISO 8601) | Date   |

## 3. Endpoint Quick Index

**Audience:** FE

| #   | Procedure | Method | Path           | Auth        | CQRS    |
| --- | --------- | ------ | -------------- | ----------- | ------- |
| Q1  | `list`    | GET    | `/hello`       | `public`    | query   |
| Q2  | `get`     | GET    | `/hello/{id}`  | `public`    | query   |
| Q3  | `world`   | GET    | `/hello/world` | `public`    | query   |
| C1  | `create`  | POST   | `/hello`       | `protected` | command |
| C2  | `remove`  | DELETE | `/hello/{id}`  | `protected` | command |

## 4. Queries

### Q1: `GET /hello` — `list`

**Audience:** FE (shape), BE (behavior)

**Purpose:** Paginated listing of all greetings, optionally filtered by name.

**Input:** `SHelloListInput` = `paginationInput` merged with an optional `filter.name`

| Field         | Type   | Required | Default | Constraints                  |
| ------------- | ------ | -------- | ------- | ---------------------------- |
| `page`        | number | no       | 1       | coerced, integer ≥1          |
| `filter.name` | string | no       | —       | partial match, max 256 chars |

**Output:** `SHelloListOutput` = `{ pagination, items }`

| Field                | Type           | Description              |
| -------------------- | -------------- | ------------------------ |
| `pagination.page`    | number         | Current page             |
| `pagination.hasNext` | boolean        | Whether more pages exist |
| `items[]`            | `SHelloBase[]` | Full greeting objects    |

**Behavior:**

- Page size is server-defined (not client-configurable).
- `filter.name` performs a case-insensitive substring match.
- Non-admin users are capped at page 10. Admins have no page cap.
- An empty result (`items: []`) is a valid response, not an error.

**Events Emitted**

None — queries are read-only.

**Errors**

| Code          | HTTP | Trigger                          |
| ------------- | ---- | -------------------------------- |
| `BAD_REQUEST` | 400  | `page` is not a positive integer |
| `FORBIDDEN`   | 403  | Non-admin requested page > 10    |

---

### Q2: `GET /hello/{id}` — `get`

**Audience:** FE (shape), BE (behavior)

**Purpose:** Fetches a single greeting by its nanoid.

**Input:** `SHelloGetInput` = pick(id)

| Field | Type   | Required | Constraints  |
| ----- | ------ | -------- | ------------ |
| `id`  | string | yes      | valid nanoid |

**Output:** `SHelloGetOutput` = `SHelloBase` (full object)

**Behavior:**

- Lookup by primary key only.
- Cacheable (idempotent GET).

**Events Emitted**

None — queries are read-only.

**Errors**

| Code          | HTTP | Trigger                       |
| ------------- | ---- | ----------------------------- |
| `BAD_REQUEST` | 400  | `id` is not a valid nanoid    |
| `NOT_FOUND`   | 404  | No greeting with the given id |

---

### Q3: `GET /hello/world` — `world`

**Audience:** FE (shape), BE (behavior)

**Purpose:** Returns a personalized greeting computed from the input name. Stateless — reads no storage.

**Input:** `SHelloWorldInput` = pick(name)

| Field  | Type   | Required | Constraints   |
| ------ | ------ | -------- | ------------- |
| `name` | string | yes      | max 256 chars |

**Output:** `SHelloWorldOutput` = pick(message)

| Field     | Type   | Description                  |
| --------- | ------ | ---------------------------- |
| `message` | string | Greeting text, max 256 chars |

**Behavior:**

- Pure computation from input; no database access.
- Cacheable (idempotent GET).

**Events Emitted**

None — queries are read-only.

**Errors**

| Code          | HTTP | Trigger                              |
| ------------- | ---- | ------------------------------------ |
| `BAD_REQUEST` | 400  | `name` is empty or exceeds 256 chars |

## 5. Commands

### C1: `POST /hello` — `create`

**Audience:** BE (implementation), FE (error handling)

**Purpose:** Creates a new greeting. Returns the full created record with server-assigned `id` and `createdAt`.

**Input:** `SHelloCreateInput` = omit(id, createdAt)

| Field     | Type   | Required | Constraints   |
| --------- | ------ | -------- | ------------- |
| `name`    | string | yes      | max 256 chars |
| `message` | string | yes      | max 256 chars |

**Output:** `SHelloCreateOutput` = `SHelloBase` (full object with server fields populated)

**Behavior:**

- Server generates `id` (nanoid) and `createdAt` (current timestamp).
- Not idempotent: two identical requests produce two distinct greetings.
- Returns 200 (oRPC convention).

**Events Emitted**

| Event           | Channel       | Payload      | Delivery | JS Identifier  |
| --------------- | ------------- | ------------ | -------- | -------------- |
| `hello.created` | `event-store` | `SHelloBase` | outbox   | `EHelloCreate` |

**Errors**

| Code           | HTTP | Trigger                                        |
| -------------- | ---- | ---------------------------------------------- |
| `BAD_REQUEST`  | 400  | `name` or `message` empty or exceeds 256 chars |
| `UNAUTHORIZED` | 401  | Missing or invalid auth token                  |

---

### C2: `DELETE /hello/{id}` — `remove`

**Audience:** BE (implementation), FE (error handling + idempotency)

**Purpose:** Deletes a greeting by its id. Returns the id of the deleted record.

**Input:** `SHelloRemoveInput` = pick(id)

| Field | Type   | Required | Constraints  |
| ----- | ------ | -------- | ------------ |
| `id`  | string | yes      | valid nanoid |

**Output:** `SHelloRemoveOutput` = pick(id)

**Behavior:**

- Idempotent: deleting the same id twice returns success both times. The second delete is a no-op.
- Authorization: handler enforces that the caller owns the greeting (not expressed in the contract's meta).

**Events Emitted**

| Event           | Channel       | Payload              | Delivery | JS Identifier  |
| --------------- | ------------- | -------------------- | -------- | -------------- |
| `hello.removed` | `event-store` | `SHelloRemoveOutput` | outbox   | `EHelloRemove` |

Backend implementations must publish `hello.removed` after deleting the greeting. Idempotent deletes (second call, no-op) do not re-emit the event.

**Errors**

| Code           | HTTP | Trigger                       |
| -------------- | ---- | ----------------------------- |
| `BAD_REQUEST`  | 400  | `id` is not a valid nanoid    |
| `UNAUTHORIZED` | 401  | Missing or invalid auth token |
| `NOT_FOUND`    | 404  | No greeting with the given id |

## 6. Business Rules

**Audience:** BE

| Rule                                      | Enforcement Point                                         | Affected Procedures |
| ----------------------------------------- | --------------------------------------------------------- | ------------------- |
| Greetings are immutable after create      | No update procedure exists in the contract                | —                   |
| Deletion is idempotent                    | Handler returns success on re-delete; no-op after first   | C2                  |
| Non-admins capped at page 10 on listing   | Handler checks caller role; returns `FORBIDDEN` above cap | Q1                  |
| Caller must own the greeting to delete it | Handler compares caller identity to greeting owner        | C2                  |

## 7. Authorization Matrix

**Audience:** Both

| Auth Level  | Meaning                                         | Procedures |
| ----------- | ----------------------------------------------- | ---------- |
| `public`    | No auth required                                | Q1, Q2, Q3 |
| `protected` | Valid JWT required; ownership checks in handler | C1, C2     |

**Token requirements:** `Authorization: Bearer <jwt>`. Handler reads `sub` claim for ownership checks.

## 8. Event Catalog

**Audience:** BE

| Event           | Channel       | Published By  | Payload              | Delivery | JS Identifier  |
| --------------- | ------------- | ------------- | -------------------- | -------- | -------------- |
| `hello.created` | `event-store` | `create` (C1) | `SHelloBase`         | outbox   | `EHelloCreate` |
| `hello.removed` | `event-store` | `remove` (C2) | `SHelloRemoveOutput` | outbox   | `EHelloRemove` |

`hello.removed` is emitted only on the first delete. Subsequent idempotent deletes do not re-emit.

## 9. Edge Cases

**Audience:** Both

- **Delete non-existent greeting** — `remove` is idempotent: the first call deletes and returns success; subsequent calls also return success (no-op).
- **List with no results** — `list` returns `items: []` with `pagination.hasNext: false`. Not an error.
- **Empty name/message** — Rejected at schema validation layer (valibot `maxLength` with empty strings). Returns `BAD_REQUEST`.
- **Page 0 or negative** — Rejected at schema validation (`minValue(1)` on `page`). Returns `BAD_REQUEST`.

## 10. Error Code Catalog

**Audience:** Both

| Code           | HTTP | Message                  | Trigger                                                                    |
| -------------- | ---- | ------------------------ | -------------------------------------------------------------------------- |
| `BAD_REQUEST`  | 400  | Validation failed        | Schema constraint violation (empty field, invalid nanoid, bad page number) |
| `UNAUTHORIZED` | 401  | Missing or invalid token | No `Authorization` header or expired/invalid JWT                           |
| `FORBIDDEN`    | 403  | Page limit exceeded      | Non-admin requested page > 10                                              |
| `NOT_FOUND`    | 404  | Greeting not found       | `id` does not match any existing greeting                                  |

## 11. Related Resources & Dependencies

**Audience:** Both

This resource has no dependencies on other resources and no other resources depend on it.

| Direction | Resource | Integration Point |
| --------- | -------- | ----------------- |
| —         | —        | —                 |
