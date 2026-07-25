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
  .route({ method: "GET", path: "/hello/world" })
  .meta({ auth: "public" })
  .input(SHelloWorldInput)
  .output(SHelloWorldOutput);
