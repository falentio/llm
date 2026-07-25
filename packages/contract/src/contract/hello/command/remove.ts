import * as v from "valibot";
import { oc } from "../../../orpc/index.ts";
import { SHelloBase } from "../schema.ts";

export const SHelloRemoveInput = v.pick(SHelloBase, ["id"]);

export const SHelloRemoveOutput = v.pick(SHelloBase, ["id"]);

/**
 * Deletes a greeting by its id.
 *
 * @errors
 * - `BAD_REQUEST` — id is not a valid nanoid.
 * - `UNAUTHORIZED` — caller is not authenticated.
 * - `NOT_FOUND` — no greeting with the given id.
 */
export const remove = oc
  .route({ method: "DELETE", path: "/hello/{id}" })
  .meta({ auth: "protected" })
  .input(SHelloRemoveInput)
  .output(SHelloRemoveOutput);
