# AGENTS.md — `@lomba/contract`

This package is the **single source of truth for the API surface**. It defines oRPC
contracts (routes + valibot schemas) using a **contract-first** approach. It contains
**definitions only** — no handlers, no middleware, no business logic, no build output.
Implementations live in `apps/*` (via `@orpc/server`'s `implement(contract)`).

## Stack & versions

- **oRPC `1.x` (stable, currently 1.14.x)** — NOT the `2.0.0-beta` line.
- **valibot** — schema validation (Standard Schema compatible with oRPC).
- **TypeScript 6** — strict, `noEmit`, explicit `.ts` import extensions.

> **WARNING — docs mismatch.** Most oRPC documentation online (orpc.dev / v2.orpc.dev)
> describes the **2.0 beta** API, where OpenAPI metadata is attached via
> `.meta(openapi({ method, path }))`. **That API does not exist in 1.x.** In 1.x there is
> no `openapi()` helper and no `defineMeta`. Always verify against the installed `1.x`
> types, not the web docs.

## The one rule that matters most: `.route()` vs `.meta()`

In oRPC **1.x** the `OpenAPIGenerator` reads **all** OpenAPI operation metadata from the
procedure's **`route`** — and **nothing** from `meta`. Confirmed fields it reads:
`route.method`, `route.path`, `route.spec`, `route.operationId`, `route.summary`,
`route.description`, `route.deprecated`, `route.tags`.

- **`.route({...})`** → OpenAPI operation metadata. Already fully typed by oRPC's `Route`
  interface (`method?: HTTPMethod`, `path?: HTTPPath`, `operationId?`, `summary?`,
  `description?`, `deprecated?`, `tags?`, `spec?`). **Do not hand-type these.**
- **`.meta({...})`** → custom metadata read by middleware/plugins. Typed here via
  `$meta<AuthMeta>` (see `src/orpc/`). Use this for cross-cutting concerns like auth, **not**
  for OpenAPI fields.

Putting `method`/`path` in `.meta()` will **silently fail** to generate OpenAPI routes.

## Directory structure

```
src/
├── orpc/                     # typed oRPC builder infrastructure
│   ├── meta.ts               # AuthMeta interface (the typed meta shape)
│   └── index.ts              # `oc` = base oc extended with $meta<AuthMeta>
├── contract/
│   └── {resource}/           # one folder per resource (e.g. hello/)
│       ├── schema.ts         # S{Resource}Base — the resource's base schema ONLY
│       ├── events.ts         # E{Resource}{Action} = createEvent<T> (one per command)
│       ├── SPECS.md          # human-readable contract: behavior, events, business rules
│       ├── query/            # CQRS query procedures (read operations)
│       │   └── {procedure}.ts
│       ├── command/          # CQRS command procedures (write operations)
│       │   └── {procedure}.ts
│       └── index.ts          # assembles procedures: export const {resource} = { ... }
├── schema/
│   └── index.ts              # schemas shared ACROSS resources (empty for now)
├── contract.ts               # export const contract = { ...resources }
├── events.ts                 # root event barrel: re-exports every resource's events
├── schema.ts                 # named re-export barrel of every schema
└── index.ts                  # package entry: export * as schema; export * as event; export { contract }
```

## Naming conventions

### Schemas: `S{Resource}{Procedure|Base}{Input|Output?}`

| Schema                    | Lives in                                              | Example             |
| ------------------------- | ----------------------------------------------------- | ------------------- |
| `S{Resource}Base`         | `contract/{resource}/schema.ts`                       | `SHelloBase`        |
| `S{Resource}{Proc}Input`  | `contract/{resource}/{command\|query}/{procedure}.ts` | `SHelloWorldInput`  |
| `S{Resource}{Proc}Output` | `contract/{resource}/{command\|query}/{procedure}.ts` | `SHelloWorldOutput` |
| shared (cross-resource)   | `schema/index.ts`                                     | —                   |

- Folder/file names are **lowercase** (`hello/`, `world.ts`); the PascalCase resource and
  procedure names are concatenated into the schema identifier (`hello`+`world` → `SHelloWorld…`).
- `Output` is optional in the suffix sense that every procedure with an output names it
  `…Output`; omit only if a procedure genuinely has no output schema.

### Procedures & resources

- Resource folder = singular noun (`hello`, `account`, `submission`).
- Procedure file = the action (`world`, `create`, `update`, `find`, `list`), placed under `query/` or `command/`.
- The exported procedure const matches the file name (`world.ts` → `export const world`).

### Events: `E{Resource}{Action}`

Events are typed domain messages published by command procedures. They live at
`contract/{resource}/events.ts` and use `createEvent<T>` from `@lomba/utils`:

```ts
import * as v from "valibot";
import { createEvent } from "@lomba/utils";
import { SHelloCreateOutput } from "./command/create.ts";

export const EHelloCreate = createEvent<v.InferOutput<typeof SHelloCreateOutput>>("hello.created");
```

| Rule       | Detail                                                                                                |
| ---------- | ----------------------------------------------------------------------------------------------------- |
| Identifier | `E{Resource}{Action}` — PascalCase resource + PascalCase action (e.g. `EHelloCreate`, `EHelloRemove`) |
| Event name | `{resource}.{past-tense-verb}` — lowercase dotted (e.g. `hello.created`, `hello.removed`)             |
| Type param | `v.InferOutput<typeof S{Resource}{Proc}Output>` — the command's output schema type                    |
| Location   | `contract/{resource}/events.ts` — one file per resource                                               |
| Barrel     | `src/events.ts` re-exports every resource's events. Consumers import `event` from the package root    |

- Events are **definitions only** — no emitter, no listener, no side effects. Backend `apps/*`
  wire the `EventEmitter` to the defined event names.
- Only **commands** publish events. Queries never emit.

## The typed builder (`src/orpc/`)

`src/orpc/index.ts` exports the **only** `oc` you should use inside this package:

```ts
import { oc as baseOc } from "@orpc/contract";
import type { AuthMeta } from "./meta.ts";

export const oc = baseOc.$meta<AuthMeta>({});
```

`AuthMeta` (`src/orpc/meta.ts`):

```ts
import type { Meta } from "@orpc/contract";

export interface AuthMeta extends Meta {
  auth?: "public" | "protected" | "admin";
}
```

- Always `import { oc } from "../../orpc/index.ts"` (relative), **never** from
  `@orpc/contract` directly — that would bypass the typed meta.
- `Meta`, `HTTPMethod`, `HTTPPath`, and `Route` are all re-exported by `@orpc/contract`, so
  this package needs **no** `@orpc/server` / `@orpc/client` dependency.
- To add a new meta concern, extend `AuthMeta` (or add a sibling interface) — keep meta
  typed; never fall back to loose objects.

## Schema derivation rules

### Rule 1: Procedure Input/Output must derive from the resource base

Every `S{Resource}{Proc}Input` and `S{Resource}{Proc}Output` **must** be derived from
`S{Resource}Base` using valibot's schema composition utilities:

- `v.pick(SBase, [...])` — select a subset of fields
- `v.omit(SBase, [...])` — exclude specific fields
- `v.partial(Schema)` / `v.partial(Schema, keys)` — make all/specific entries optional
- `v.entriesFromObjects([...])` — merge multiple object schemas (results passed to `v.object()`)
- Direct reference (`SBase` itself) when the full shape is needed

**Never** define a procedure Input/Output as a standalone `v.object({...})` that does not
reference the resource base. If a procedure needs fields not in the base, add them to the
base first, then derive.

### Rule 2: Base schemas must use shared primitives

`S{Resource}Base` fields must use the shared primitive schemas from `src/schema/index.ts`
instead of inline valibot primitives wherever a matching shared schema exists:

| Instead of                 | Use              |
| -------------------------- | ---------------- |
| `v.string()` (≤32 chars)   | `string32`       |
| `v.string()` (≤64 chars)   | `string64`       |
| `v.string()` (≤256 chars)  | `string256`      |
| `v.string()` (≤1024 chars) | `string1024`     |
| `v.string()` (≤4096 chars) | `string4096`     |
| `v.nanoid()`               | `nanoid`         |
| `v.number()` (coerced)     | `coercedNumber`  |
| `v.boolean()` (coerced)    | `coercedBoolean` |
| `v.date()` (coerced)       | `coercedDate`    |

Only use raw valibot primitives when no shared schema fits (e.g. `v.boolean()` for a
non-coerced flag, `v.array(...)`, `v.literal(...)`, `v.enum_(...)`).

## Anatomy of a procedure file

```ts
import * as v from "valibot";
import { oc } from "../../../orpc/index.ts";
import { SHelloBase } from "../schema.ts";

export const SHelloWorldInput = v.pick(SHelloBase, ["name"]);

export const SHelloWorldOutput = v.pick(SHelloBase, ["message"]);

/**
 * Returns a personalized greeting message.
 *
 * @errors
 * - `BAD_REQUEST` — name is empty or exceeds max length.
 */
export const world = oc
  .route({ method: "GET", path: "/hello/world" }) // OpenAPI routing (read by the generator)
  .meta({ auth: "public" }) // typed auth marker (read by middleware)
  .input(SHelloWorldInput)
  .output(SHelloWorldOutput);
```

- Input and Output **must** derive from the base via `v.pick`, `v.omit`, `v.extend`, etc.
- `.route()` before `.input()`/`.output()`; `.meta()` can sit between them.

## Mandatory JSDoc on procedures

Every exported procedure const **must** have a JSDoc block immediately above it. The JSDoc
must contain, in order:

1. **Summary** — one line explaining _why_ this procedure exists.
2. **`@errors`** — a bullet list of error codes this procedure may throw, each with a
   one-line reason. Standard oRPC codes use their name directly; domain-specific custom
   codes append the HTTP status in parentheses, e.g. `SLUG_CONFLICT(400)`. Implementations
   throw custom codes via `new ORPCError("SLUG_CONFLICT", { status: 400 })`.

### oRPC error code reference

| Code                     | HTTP |
| ------------------------ | ---- |
| `BAD_REQUEST`            | 400  |
| `UNAUTHORIZED`           | 401  |
| `PAYMENT_REQUIRED`       | 402  |
| `FORBIDDEN`              | 403  |
| `NOT_FOUND`              | 404  |
| `METHOD_NOT_SUPPORTED`   | 405  |
| `NOT_ACCEPTABLE`         | 406  |
| `TIMEOUT`                | 408  |
| `CONFLICT`               | 409  |
| `GONE`                   | 410  |
| `PRECONDITION_FAILED`    | 412  |
| `PAYLOAD_TOO_LARGE`      | 413  |
| `UNSUPPORTED_MEDIA_TYPE` | 415  |
| `UNPROCESSABLE_CONTENT`  | 422  |
| `PRECONDITION_REQUIRED`  | 428  |
| `TOO_MANY_REQUESTS`      | 429  |
| `CLIENT_CLOSED_REQUEST`  | 499  |
| `INTERNAL_SERVER_ERROR`  | 500  |
| `NOT_IMPLEMENTED`        | 501  |
| `BAD_GATEWAY`            | 502  |
| `SERVICE_UNAVAILABLE`    | 503  |
| `GATEWAY_TIMEOUT`        | 504  |

Custom domain-specific codes follow the pattern `CODE_NAME(HTTP_STATUS)`, e.g.
`SLUG_CONFLICT(400)`. Implementations throw them via
`new ORPCError("SLUG_CONFLICT", { status: 400 })`. Register custom codes via module
augmentation of `ORPCErrorCode` in `@orpc/server`.

## How to add a new resource (e.g. `account`)

1. Create `src/contract/account/schema.ts`:
   ```ts
   import * as v from "valibot";
   import { nanoid, string64, string256 } from "../../schema/index.ts";

   export const SAccountBase = v.object({
     id: nanoid,
     name: string64,
     email: string256,
   });
   ```
2. Create one file per procedure in `query/` or `command/`, e.g. `src/contract/account/command/update.ts`:
   ```ts
   import * as v from "valibot";
   import { oc } from "../../../orpc/index.ts";
   import { SAccountBase } from "../schema.ts";

   export const SAccountUpdateInput = v.pick(SAccountBase, ["id", "name", "email"]);
   export const SAccountUpdateOutput = SAccountBase;

   /**
    * Updates an existing account's profile fields.
    *
    * @errors
    * - `UNAUTHORIZED` — caller is not authenticated.
    * - `NOT_FOUND` — no account with the given id.
    * - `EMAIL_CONFLICT(409)` — email already taken by another account.
    */
   export const update = oc
     .route({ method: "PATCH", path: "/accounts/{id}" })
     .meta({ auth: "protected" })
     .input(SAccountUpdateInput)
     .output(SAccountUpdateOutput);
   ```
3. Create `src/contract/account/index.ts`:
   ```ts
   import { update } from "./command/update.ts";
   export const account = { update };
   ```
4. Create `src/contract/account/events.ts` — one `E{Resource}{Action}` per command that emits:
   ```ts
   import * as v from "valibot";
   import { createEvent } from "@lomba/utils";
   import { SAccountUpdateOutput } from "./command/update.ts";

   export const EAccountUpdate =
     createEvent<v.InferOutput<typeof SAccountUpdateOutput>>("account.updated");
   ```
5. Create `src/contract/account/SPECS.md` — see `contract/hello/SPECS.md` for the template.
6. Register the resource in `src/contract.ts`:
   ```ts
   import { account } from "./contract/account/index.ts";
   import { hello } from "./contract/hello/index.ts";
   export const contract = { hello, account };
   ```
7. Re-export the schemas in `src/schema.ts` (named exports):
   ```ts
   export { SAccountBase } from "./contract/account/schema.ts";
   export { SAccountUpdateInput, SAccountUpdateOutput } from "./contract/account/command/update.ts";
   ```
8. Re-export the events in `src/events.ts`:
   ```ts
   export { EAccountUpdate } from "./contract/account/events.ts";
   ```
9. Run `pnpm typecheck` and `pnpm lint`.

## How to add a procedure to an existing resource

1. Add `src/contract/{resource}/{command|query}/{procedure}.ts` (Input/Output schemas + `oc` route).
2. Add the procedure to `src/contract/{resource}/index.ts`'s object.
3. If the procedure is a **command**, add an event to `src/contract/{resource}/events.ts` (one `E{Resource}{Action}` per command).
4. Add the schema re-exports to `src/schema.ts`.
5. Update `src/contract/{resource}/SPECS.md` — add the procedure to §3, its subsection in §4 or §5, and (if a command) the event to §8.
6. `pnpm typecheck` + `pnpm lint`.

## Shared schemas

Schemas reused across multiple resources go in `src/schema/index.ts`. They are surfaced
through `src/schema.ts` via `export * from "./schema/index.ts"`. Keep resource-specific
schemas in the resource folder; only promote genuinely shared ones (e.g. pagination, an
`id` wrapper) here.

### Available shared primitives

| Schema            | Description                                                            |
| ----------------- | ---------------------------------------------------------------------- |
| `string32`        | `v.string()` with `maxLength(32)`                                      |
| `string64`        | `v.string()` with `maxLength(64)`                                      |
| `string256`       | `v.string()` with `maxLength(256)`                                     |
| `string1024`      | `v.string()` with `maxLength(1024)`                                    |
| `string4096`      | `v.string()` with `maxLength(4096)`                                    |
| `nanoid`          | `v.pipe(v.string(), v.nanoid())`                                       |
| `coercedNumber`   | input: `string` (base-10) \| `number` → output: `number`               |
| `coercedBoolean`  | input: `"true"` \| `"false"` \| `boolean` → output: `boolean`          |
| `coercedDate`     | input: `Date` \| `number` (unix ms) \| `string` (ISO) → output: `Date` |
| `paginationInput` | `v.object({ page: optional coercedNumber })`                           |
| `paginationMeta`  | `v.object({ page: coercedNumber, hasNext: coercedBoolean })`           |

## Public API

Consumers import from the package root:

```ts
import { contract, schema } from "@lomba/contract";

contract.hello.world; // the oRPC contract procedure
schema.SHelloBase; // the valibot schema
```

`src/index.ts` is the only public entry (`package.json` `exports["."] = "./src/index.ts"`).
Everything under `src/orpc/` is **internal** infrastructure and is not re-exported.

## No-build convention

- `package.json` `exports` points **directly at `.ts` source**. There is no `dist`, no
  `tsc` emit, no bundling. Apps consume this package's source through Vite + the pnpm
  workspace symlink.
- Never add a `build` script, an `outDir`, or `composite`/project references here.
- `tsconfig.json` extends `../../tsconfig.base.json` (`noEmit`, `moduleResolution: bundler`,
  `allowImportingTsExtensions`). Use **explicit `.ts` extensions** in all relative imports.

## Dependencies

- Runtime deps: `@orpc/contract`, `valibot` — both via `catalog:`.
- **Never** add `@orpc/server`, `@orpc/client`, or `@orpc/openapi` here. This package is
  contract-only; those belong in the implementing/serving apps. `@orpc/openapi`
  (`OpenAPIGenerator`, valibot converter) is consumed by the app that generates the spec.
- To add a shared dependency, add it to the `catalog:` in the root `pnpm-workspace.yaml`
  first, then reference it as `"catalog:"`.

## Authentication & OpenAPI docs (where they belong)

- **Enforcement** (parsing tokens, throwing `UNAUTHORIZED`, injecting `user` into context)
  is **middleware in `apps/*`** — it reads `meta.auth` to decide what to protect. Nothing
  enforceable lives in this package.
- **OpenAPI security schemes** (`securitySchemes`, `security`) are emitted by the app's
  `OpenAPIGenerator`. To attach per-route security in the contract, use the route `spec`
  callback:
  ```ts
  .route({ spec: (s) => ({ ...s, security: [{ bearerAuth: [] }] }) })
  ```
  The `auth` meta marker and the OpenAPI `security` are complementary: meta drives runtime
  enforcement, `spec.security` drives the generated docs.

## Commands

Run from the repo root (they traverse the whole workspace, including this package):

```bash
pnpm typecheck     # tsc for root + every workspace (recursive)
pnpm lint          # oxlint
pnpm format        # oxfmt --write
pnpm format:check  # oxfmt --check
pnpm test          # vitest
```

From inside `packages/contract`, `pnpm typecheck` runs this package's own `tsc`.

## Hard rules

- Definitions only: no handlers, no middleware, no side effects, no I/O.
- Use the local typed `oc` from `src/orpc/`, never the bare `@orpc/contract` `oc`.
- OpenAPI fields → `.route()`; custom concerns → typed `.meta()`. Never mix them.
- Follow the `S{Resource}{Procedure|Base}{Input|Output?}` schema naming exactly.
- Procedure Input/Output **must** derive from `S{Resource}Base` via `v.pick`, `v.omit`,
  `v.extend`, `v.partialPick`, `v.partialOmit`, or direct reference. Never a standalone
  `v.object({...})` that ignores the base.
- Base schemas **must** use shared primitives from `src/schema/index.ts` (`string32`,
  `string64`, `string256`, `string1024`, `string4096`, `nanoid`, `coercedNumber`,
  `coercedBoolean`, `coercedDate`) instead of inline valibot primitives where a match exists.
- Every procedure const **must** have a JSDoc with: summary and `@errors` (standard oRPC
  codes or custom `CODE_NAME(HTTP_STATUS)`). No exceptions.
- Explicit `.ts` extensions on all relative imports.
- No comments in code unless explicitly requested.
- Always finish with `pnpm typecheck` and `pnpm lint` green.
