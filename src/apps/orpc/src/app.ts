import { contract } from "@llm/contract";
import { implement } from "@orpc/server";

export function createApp() {
  return implement(contract, {});
}
