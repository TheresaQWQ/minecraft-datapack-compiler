import type { VersionProfile } from "./profile.js";
import { profile as profile_101_1 } from "./101.1/index.js";
import { profile as profile_4 } from "./4/index.js";

export type { VersionProfile } from "./profile.js";

export const list = [
  {
    format: "4",
    minecraft: ["1.13", "1.14.4"],
  },
  {
    format: "5",
    minecraft: ["1.15", "1.16.1"],
  },
  {
    format: "6",
    minecraft: ["1.16.2", "1.16.5"],
  },
  {
    format: "7",
    minecraft: ["1.17", "1.17.1"],
  },
  {
    format: "8",
    minecraft: ["1.18", "1.18.1"],
  },
  {
    format: "9",
    minecraft: ["1.18.2"],
  },
  {
    format: "10",
    minecraft: ["1.19", "1.19.3"],
  },
  {
    format: "12",
    minecraft: ["1.19.4"],
  },
  {
    format: "15",
    minecraft: ["1.20", "1.20.1"],
  },
  {
    format: "18",
    minecraft: ["1.20.2"],
  },
  {
    format: "26",
    minecraft: ["1.20.3", "1.20.4"],
  },
  {
    format: "41",
    minecraft: ["1.20.5", "1.20.6"],
  },
  {
    format: "48",
    minecraft: ["1.21", "1.21.1"],
  },
  {
    format: "57",
    minecraft: ["1.21.2", "1.21.3"],
  },
  {
    format: "61",
    minecraft: ["1.21.4"],
  },
  {
    format: "71",
    minecraft: ["1.21.5"],
  },
  {
    format: "80",
    minecraft: ["1.21.6"],
  },
  {
    format: "81",
    minecraft: ["1.21.7", "1.21.8"],
  },
  {
    format: "88.0",
    minecraft: ["1.21.9", "1.21.10"],
  },
  {
    format: "94.1",
    minecraft: ["1.21.11"],
  },
  {
    format: "101.1",
    minecraft: ["26.1", "26.2"],
  },
];

export interface VersionEntry {
  format: string;
  minecraft: string[];
}

export function latest(): VersionEntry {
  const entry = list[list.length - 1];
  if (entry === undefined) {
    throw new Error("Version list is empty");
  }
  return entry;
}

export function latestPackFormat(): number {
  const raw = latest().format;
  const int = Number.parseInt(raw, 10);
  if (Number.isNaN(int)) {
    throw new Error(`Cannot parse pack_format: ${raw}`);
  }
  return int;
}

export const profiles: Readonly<Record<string, VersionProfile>> = {
  [profile_4.format]: profile_4,
  [profile_101_1.format]: profile_101_1,
};

export function getProfile(format: string): VersionProfile | undefined {
  return profiles[format];
}

export function latestProfile(): VersionProfile {
  const format = latest().format;
  const profile = profiles[format];
  if (profile === undefined) {
    throw new Error(`Missing VersionProfile for format ${format}`);
  }
  return profile;
}

export function implementedFormats(): string[] {
  return Object.keys(profiles);
}

export function resolveProfile(
  format?: string,
): { ok: true; profile: VersionProfile } | { ok: false; error: string } {
  if (format === undefined || format.length === 0) {
    return { ok: true, profile: latestProfile() };
  }
  const profile = getProfile(format);
  if (profile === undefined) {
    const known = implementedFormats().join(", ");
    return {
      ok: false,
      error: `Unsupported target version format "${format}"; implemented: ${known}`,
    };
  }
  return { ok: true, profile };
}
