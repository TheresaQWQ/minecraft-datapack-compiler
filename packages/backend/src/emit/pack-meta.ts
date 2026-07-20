import type { VersionProfile } from "../versions/profile.js";

export function packMeta(description: string, profile: VersionProfile): string {
  const meta = {
    pack: {
      description,
      ...profile.packMetaPackFields(),
    },
  };
  return JSON.stringify(meta, null, 2) + "\n";
}
