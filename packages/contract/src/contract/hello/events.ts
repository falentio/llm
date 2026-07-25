import * as v from "valibot";
import { createEvent } from "@lomba/utils";
import { SHelloCreateOutput } from "./command/create.ts";
import { SHelloRemoveOutput } from "./command/remove.ts";

export const EHelloCreate = createEvent<v.InferOutput<typeof SHelloCreateOutput>>("hello.created");

export const EHelloRemove = createEvent<v.InferOutput<typeof SHelloRemoveOutput>>("hello.removed");
