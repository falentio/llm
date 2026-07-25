import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import type { DB } from "better-auth/adapters/drizzle";
import { admin, lastLoginMethod, username } from "better-auth/plugins";

export interface CreateAuthDependencies {
  db: DB;
  baseURL?: string;
  secret?: string;
  trustedOrigins?: string[];
}

export function createAuth(deps: CreateAuthDependencies) {
  return betterAuth({
    ...(deps.baseURL && { baseURL: deps.baseURL }),
    ...(deps.secret && { secret: deps.secret }),
    ...(deps.trustedOrigins && { trustedOrigins: deps.trustedOrigins }),
    database: drizzleAdapter(deps.db, { provider: "sqlite" }),
    emailAndPassword: { enabled: true },
    plugins: [username(), admin(), lastLoginMethod()],
  });
}

export type Auth = ReturnType<typeof createAuth>;
