export function functionTag(functionId: string): string {
  const tag = {
    values: [functionId],
  };
  return JSON.stringify(tag, null, 2) + "\n";
}
