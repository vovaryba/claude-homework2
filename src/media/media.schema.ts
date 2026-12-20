import { z } from "zod";
import { MediaStatus, MediaType } from "../../generated/prisma/enums.ts";

export const mediaTypeSchema = z.enum(MediaType);
export const mediaStatusSchema = z.enum(MediaStatus);

const titleSchema = z.string().trim().min(1).max(100);

export const ratingSchema = z.number().int().min(1).max(5);

export const createMediaSchema = z.strictObject({
  title: titleSchema,
  type: mediaTypeSchema,
  status: mediaStatusSchema.default("planned"),
  rating: ratingSchema.optional(),
});

export const updateMediaSchema = z
  .strictObject({
    title: titleSchema.optional(),
    type: mediaTypeSchema.optional(),
    status: mediaStatusSchema.optional(),
    rating: ratingSchema.optional(),
  })
  .refine((changes) => Object.keys(changes).length > 0, {
    error: "At least one field is required",
    // Skip when the body already has other errors, such as unknown fields.
    when: (payload) => payload.issues.length === 0,
  });

// Query values match in any letter case. A repeated parameter arrives as an
// array, is passed through unchanged and fails the enum.
function caseInsensitive<T extends z.ZodType>(schema: T) {
  return z.preprocess(
    (value) => (typeof value === "string" ? value.toLowerCase() : value),
    schema,
  );
}

function isMediaType(value: string): value is MediaTypeValue {
  return mediaTypeSchema.safeParse(value).success;
}

const TYPE_LIST_ERROR = `Expected a comma-separated list of ${mediaTypeSchema.options
  .map((type) => `"${type}"`)
  .join("|")}`;

// A comma-separated list of types: spaces around each type are trimmed, any
// letter case matches, a repeated type counts once. An unknown or empty element
// gives one issue for the whole list, however long it is. A repeated parameter
// arrives as an array and fails `z.string()`.
const typeListSchema = z.string().transform((value, ctx) => {
  const types = value.split(",").map((type) => type.trim().toLowerCase());
  if (!types.every(isMediaType)) {
    ctx.issues.push({ code: "custom", message: TYPE_LIST_ERROR, input: value });
    return z.NEVER;
  }
  return [...new Set(types)];
});

export const listMediaQuerySchema = z
  .object({
    status: caseInsensitive(mediaStatusSchema).optional(),
    type: typeListSchema.optional(),
    sort: caseInsensitive(z.enum(["rating"])).optional(),
    // No default here: `order` without `sort` must stay detectable.
    order: caseInsensitive(z.enum(["asc", "desc"])).optional(),
    page: z.coerce.number().int().min(1).default(1),
    perPage: z.coerce.number().int().min(1).max(100).default(20),
  })
  .refine((query) => query.order === undefined || query.sort !== undefined, {
    path: ["order"],
    error: "order is allowed only with sort",
  });

export const mediaIdParamsSchema = z.object({
  id: z.coerce.number().int().min(1).max(2147483647),
});

export type MediaStatusValue = z.infer<typeof mediaStatusSchema>;
export type MediaTypeValue = z.infer<typeof mediaTypeSchema>;
export type ListSortValue = NonNullable<ListMediaQuery["sort"]>;
export type ListOrderValue = NonNullable<ListMediaQuery["order"]>;
export type CreateMediaInput = z.infer<typeof createMediaSchema>;
export type UpdateMediaInput = z.infer<typeof updateMediaSchema>;
export type ListMediaQuery = z.infer<typeof listMediaQuerySchema>;
export type MediaIdParams = z.infer<typeof mediaIdParamsSchema>;
