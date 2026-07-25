import * as v from "valibot";
import { oc } from "../../../orpc/index.ts";
import { SHelloBase } from "../schema.ts";
import { paginationInput, paginationMeta } from "../../../schema/index.ts";

export const SHelloListInput = v.object(
  v.entriesFromObjects([
    paginationInput,
    v.object({ filter: v.partial(v.pick(SHelloBase, ["name"])) }),
  ]),
);

export const SHelloListOutput = v.object({
  pagination: paginationMeta,
  items: v.array(SHelloBase),
});

/**
 * Lists greeting messages with page-based pagination, optionally filtered by name.
 *
 * Non-admin users are limited to the first 10 pages. Admins have unlimited page access.
 *
 * @errors
 * - `BAD_REQUEST` — page number is not a positive integer or exceeds max page 10 for non-admin.
 * - `FORBIDDEN` — non-admin user requested a page beyond the maximum public page (10).
 */
export const list = oc
  .route({ method: "GET", path: "/hello" })
  .meta({ auth: "public" })
  .input(SHelloListInput)
  .output(SHelloListOutput);
