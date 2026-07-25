import { drizzle } from "drizzle-orm/libsql";
import { createClient } from "@libsql/client";
import * as schema from "./schema/index.ts";

export function createDb(opts: { url: string; authToken?: string }) {
  const client = createClient(
    opts.authToken !== undefined ? { url: opts.url, authToken: opts.authToken } : { url: opts.url },
  );
  return drizzle({ client, schema });
}

export function createInMemoryDb() {
  const client = createClient({ url: ":memory:" });
  return drizzle({ client, schema });
}

export type Db = ReturnType<typeof createDb>;
