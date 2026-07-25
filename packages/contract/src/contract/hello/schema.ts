import * as v from "valibot";
import { string256, nanoid, coercedDate } from "../../schema/index.ts";

export const SHelloBase = v.object({
  id: nanoid,
  name: string256,
  message: string256,
  createdAt: coercedDate,
});
