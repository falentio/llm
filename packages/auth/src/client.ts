import { createAuthClient as createBetterAuthClient } from "better-auth/client";
import { adminClient, lastLoginMethodClient, usernameClient } from "better-auth/client/plugins";

export interface CreateAuthClientDependencies {
  baseURL?: string;
}

export function createAuthClient(deps: CreateAuthClientDependencies = {}) {
  return createBetterAuthClient({
    ...(deps.baseURL && { baseURL: deps.baseURL }),
    plugins: [usernameClient(), adminClient(), lastLoginMethodClient()],
  });
}

export type AuthClient = ReturnType<typeof createAuthClient>;
