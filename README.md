# llm

An OpenRouter-compatible LLM API gateway, powered by [LiteLLM](https://litellm.ai). Provides a unified, OpenAI-compatible interface to 100+ LLM providers with API key management, usage tracking, rate limiting, and model access control.

## Status

Early development. The contract-first API infrastructure is in place; the server application is not yet built.

## Architecture

```
apps/                     -- Application entry points (coming soon)
  gateway/                -- The LLM gateway server (planned)

packages/
  contract/               -- API contract definitions (oRPC + valibot)
  auth/                   -- Authentication (better-auth wrapper)
  db/                     -- Database layer (Drizzle + Turso/libSQL)
  utils/                  -- Shared utilities (typed event system)
```

The gateway will accept OpenAI-compatible requests (`/v1/chat/completions`, `/v1/models`, etc.), route them through LiteLLM to the appropriate provider, and return OpenAI-compatible responses. Each request is authenticated, rate-limited, usage-tracked, and logged.

## Tech Stack

| Layer         | Technology     | Version |
| ------------- | -------------- | ------- |
| Runtime       | Node.js        | >= 24   |
| Language      | TypeScript     | ^6.0.2  |
| Package mgr   | pnpm           | ^11.9.0 |
| API framework | oRPC           | ^1.14.8 |
| Validation    | valibot        | ^1.4.2  |
| Auth          | better-auth    | ^1.6.25 |
| ORM           | Drizzle        | ^0.45.2 |
| Database      | Turso / libSQL | ^0.15.9 |
| Gateway       | LiteLLM        | TBD     |
| Testing       | vitest         | ^4.1.10 |
| Linting       | oxlint         | ^1.75.0 |
| Formatting    | oxfmt          | ^0.60.0 |

## Getting Started

```bash
pnpm install
pnpm typecheck
pnpm lint
pnpm test
```

### Prerequisites

- Node.js >= 24
- pnpm >= 11.9

### Configuration

Copy `.env.example` (once created) to `.env` and configure:

```
DATABASE_URL=libsql://localhost:8080
DATABASE_AUTH_TOKEN=
```

## Packages

### `@llm/contract`

Contract-first API definitions using oRPC. Every route, schema, and auth requirement is declared here before any implementation.

```ts
import { contract, schema, event } from "@llm/contract";

contract.hello.world; // oRPC procedure
schema.SHelloBase; // valibot schema
event.EHelloCreate; // typed event name
```

### `@llm/auth`

Authentication via better-auth. Plugins: email/password, username, admin roles, last login tracking.

### `@llm/db`

Database layer using Drizzle ORM with Turso (SQLite-compatible libSQL). Exports `createDb()` and `createInMemoryDb()`.

### `@llm/utils`

Typed event system: `createEvent<T>(name)` and `EventEmitter` for domain events.

## Scripts

| Command             | Description              |
| ------------------- | ------------------------ |
| `pnpm lint`         | Run oxlint               |
| `pnpm lint:fix`     | Run oxlint with auto-fix |
| `pnpm format`       | Format with oxfmt        |
| `pnpm format:check` | Check formatting         |
| `pnpm typecheck`    | Type-check all packages  |
| `pnpm test`         | Run tests (vitest)       |

## CI

GitHub Actions runs lint, typecheck, and test on every push to `main` and every PR.

## License

Private — internal project.
