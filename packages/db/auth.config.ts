import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { createAuth } from "@lomba/auth/server";

const client = createClient({ url: ":memory:" });
const db = drizzle({ client });

export default createAuth({
  db,
  baseURL: "http://localhost:3000",
  secret: "auth-secret-placeholder",
});
