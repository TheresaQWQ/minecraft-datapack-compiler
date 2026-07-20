import z from "zod";

/** Recursive JSON value schema. */
export const JsonSchema: z.ZodType<unknown> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(JsonSchema),
    z.record(z.string(), JsonSchema),
  ]),
);

/** Loose schema for loot conditions (requires a `condition` field). */
export const LootConditionSchema = z
  .object({ condition: z.string() })
  .passthrough();

/** Loose schema for loot functions (requires a `function` field). */
export const LootFunctionSchema = z
  .object({ function: z.string() })
  .passthrough();

/** Loose schema for loot entries (recursively supports `children`). */
export const LootEntrySchema: z.ZodType = z.lazy(() =>
  z
    .object({
      type: z.string(),
      name: z.string().optional(),
      children: z.array(LootEntrySchema).optional(),
      weight: z.number().optional(),
      quality: z.number().optional(),
      conditions: z.array(LootConditionSchema).optional(),
      functions: z.array(LootFunctionSchema).optional(),
    })
    .passthrough(),
);

/** Loose schema for loot pools. */
export const LootPoolSchema = z
  .object({
    rolls: z.union([z.number(), z.record(z.string(), JsonSchema)]).optional(),
    bonus_rolls: z
      .union([z.number(), z.record(z.string(), JsonSchema)])
      .optional(),
    entries: z.array(LootEntrySchema).optional(),
    conditions: z.array(LootConditionSchema).optional(),
    functions: z.array(LootFunctionSchema).optional(),
  })
  .passthrough();

/** Loose schema for loot tables. */
export const LootTableSchema = z
  .object({
    type: z.string().optional(),
    pools: z.array(LootPoolSchema).optional(),
    functions: z.array(LootFunctionSchema).optional(),
  })
  .passthrough();

/** Loose schema for advancement criteria (requires a `trigger` field). */
export const AdvancementCriterionSchema = z
  .object({
    trigger: z.string(),
    conditions: z.record(z.string(), JsonSchema).optional(),
  })
  .passthrough();

/** Loose schema for advancements. */
export const AdvancementSchema = z
  .object({
    display: z.record(z.string(), JsonSchema).optional(),
    parent: z.string().optional(),
    criteria: z.record(z.string(), AdvancementCriterionSchema).optional(),
    requirements: z.array(z.array(z.string())).optional(),
    rewards: z.record(z.string(), JsonSchema).optional(),
  })
  .passthrough();

/** Loose schema for recipes (requires a `type` field). */
export const RecipeSchema = z
  .object({
    type: z.string(),
    category: z.string().optional(),
    group: z.string().optional(),
  })
  .passthrough();

/** Loose schema for tag entries (`{id, required?}` or a string). */
export const TagEntrySchema = z
  .object({ id: z.string(), required: z.boolean().optional() })
  .passthrough();

/** Loose schema for tags (requires a `values` array). */
export const TagSchema = z
  .object({
    replace: z.boolean().optional(),
    values: z.array(z.union([z.string(), TagEntrySchema])),
  })
  .passthrough();
