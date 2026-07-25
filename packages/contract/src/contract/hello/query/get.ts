import * as v from "valibot";
import { oc } from "../../../orpc/index.ts";
import { SHelloBase } from "../schema.ts";

export const SHelloGetInput = v.pick(SHelloBase, ["id"]);

export const SHelloGetOutput = SHelloBase;

/**
 * Returns a single greeting by its id.
 *
 * @errors
 * - `BAD_REQUEST` — id is not a valid nanoid.
 * - `NOT_FOUND` — no greeting with the given id.
 */
export const get = oc
  .route({ method: "GET", path: "/hello/{id}" })
  .meta({ auth: "public" })
  .input(SHelloGetInput)
  .output(SHelloGetOutput);
