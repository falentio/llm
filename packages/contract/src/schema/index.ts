import * as v from "valibot";

export const string32 = v.pipe(v.string(), v.maxLength(32));
export const string64 = v.pipe(v.string(), v.maxLength(64));
export const string256 = v.pipe(v.string(), v.maxLength(256));
export const string1024 = v.pipe(v.string(), v.maxLength(1024));
export const string4096 = v.pipe(v.string(), v.maxLength(4096));

export const nanoid = v.pipe(v.string(), v.nanoid());

export const coercedNumber = v.pipe(
  v.union([v.number(), v.pipe(v.string(), v.decimal())]),
  v.transform((val): number => (typeof val === "string" ? Number(val) : val)),
);

export const coercedBoolean = v.pipe(
  v.union([v.boolean(), v.picklist(["true", "false"])]),
  v.transform((val): boolean => (typeof val === "string" ? val === "true" : val)),
);

export const coercedDate = v.pipe(
  v.union([v.date(), v.number(), v.string()]),
  v.transform((val): Date => (val instanceof Date ? val : new Date(val))),
  v.check((d) => !Number.isNaN(d.getTime())),
);

export const paginationInput = v.object({
  page: v.optional(v.pipe(coercedNumber, v.integer(), v.minValue(1)), 1),
});

export const paginationMeta = v.object({
  page: coercedNumber,
  hasNext: coercedBoolean,
});
