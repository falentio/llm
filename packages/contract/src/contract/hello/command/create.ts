import * as v from "valibot";
import { oc } from "../../../orpc/index.ts";
import { SHelloBase } from "../schema.ts";

export const SHelloCreateInput = v.omit(SHelloBase, ["id", "createdAt"]);

export const SHelloCreateOutput = SHelloBase;

/**
 * Creates a new greeting message.
 *
 * @errors
 * - `BAD_REQUEST` — name or message is empty or exceeds max length.
 * - `UNAUTHORIZED` — caller is not authenticated.
 */
export const create = oc
  .route({ method: "POST", path: "/hello" })
  .meta({ auth: "protected" })
  .input(SHelloCreateInput)
  .output(SHelloCreateOutput);
