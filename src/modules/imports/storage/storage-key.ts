import { nanoid } from "nanoid";
import type { PrivateObjectKind } from "./types";

export function createPrivateStorageKey(kind: PrivateObjectKind): string {
  return `imports/${nanoid(24)}/${kind === "PERFORMANCE" ? "performance" : "fills"}.csv`;
}
