import z from "zod";

/** Style attributes of a text component (color, font, decorations). */
export interface TextStyle {
  color?: string | undefined;
  font?: string | undefined;
  bold?: boolean | undefined;
  italic?: boolean | undefined;
  underlined?: boolean | undefined;
  strikethrough?: boolean | undefined;
  obfuscated?: boolean | undefined;
  insertion?: string | undefined;
}

/** A structured text component object (one form of vanilla `text` JSON). */
export interface TextComponentObject extends TextStyle {
  text?: string | number | boolean | undefined;
  translate?: string | undefined;
  with?: TextComponent[] | undefined;
  score?:
    | {
        name: string;
        objective: string;
        value?: string | undefined;
      }
    | undefined;
  selector?: string | undefined;
  keybind?: string | undefined;
  nbt?: string | undefined;
  block?: string | undefined;
  entity?: string | undefined;
  storage?: string | undefined;
  interpret?: boolean | undefined;
  separator?: TextComponent | undefined;
  extra?: TextComponent[] | undefined;
}

/** Minecraft text component: one of string / component object / array. */
export type TextComponent = string | TextComponentObject | TextComponent[];

/** Loose zod validator for {@link TextStyle} (optional runtime validation). */
export const TextStyle: z.ZodType<TextStyle> = z.object({
  color: z.string().optional(),
  font: z.string().optional(),
  bold: z.boolean().optional(),
  italic: z.boolean().optional(),
  underlined: z.boolean().optional(),
  strikethrough: z.boolean().optional(),
  obfuscated: z.boolean().optional(),
  insertion: z.string().optional(),
});

/** Loose zod validator for {@link TextComponentObject} (optional runtime validation). */
export const TextComponentObject: z.ZodType<TextComponentObject> = z.object({
  color: z.string().optional(),
  font: z.string().optional(),
  bold: z.boolean().optional(),
  italic: z.boolean().optional(),
  underlined: z.boolean().optional(),
  strikethrough: z.boolean().optional(),
  obfuscated: z.boolean().optional(),
  insertion: z.string().optional(),
  text: z.union([z.string(), z.number(), z.boolean()]).optional(),
  translate: z.string().optional(),
  with: z.array(z.lazy(() => TextComponent)).optional(),
  score: z
    .object({
      name: z.string(),
      objective: z.string(),
      value: z.string().optional(),
    })
    .optional(),
  selector: z.string().optional(),
  keybind: z.string().optional(),
  nbt: z.string().optional(),
  block: z.string().optional(),
  entity: z.string().optional(),
  storage: z.string().optional(),
  interpret: z.boolean().optional(),
  separator: z.lazy(() => TextComponent).optional(),
  extra: z.array(z.lazy(() => TextComponent)).optional(),
});

/** Loose zod validator for {@link TextComponent} (optional runtime validation). */
export const TextComponent: z.ZodType<TextComponent> = z.union([
  z.string(),
  TextComponentObject,
  z.array(z.lazy(() => TextComponent)),
]);
