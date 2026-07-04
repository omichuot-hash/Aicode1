/**
 * jsonPatch.ts
 * Lightweight RFC 6902-style diff/patch engine for subtitle card arrays.
 * Produces replace/add/remove operations between two SubtitleCard arrays.
 * Designed for the useSubtitleHistory sessionStorage persistence layer.
 *
 * No external dependencies. ~80 lines.
 */

export interface SubtitleCard {
  start_time_ms: number;
  end_time_ms: number;
  text: string;
}

export type PatchOp =
  | { op: "replace"; path: string; value: unknown }
  | { op: "add";     path: string; value: unknown }
  | { op: "remove";  path: string };

/**
 * diff
 * Compute a minimal patch (array of RFC 6902 operations) transforming `prev`
 * into `next`. Detects per-field changes for cards that exist in both versions,
 * additions for new tail cards, and removals for dropped cards.
 *
 * Falls back to a full-replace sentinel `[{ op: "replace", path: "/", value: next }]`
 * when the structural change is too large to represent efficiently (i.e. more than
 * half the cards changed position or were deleted/inserted in the middle).
 */
export function diff(prev: SubtitleCard[], next: SubtitleCard[]): PatchOp[] {
  const ops: PatchOp[] = [];

  // If prev is empty or more than half the cards changed structurally, emit a full-replace
  const structuralChanges = Math.abs(next.length - prev.length);
  if (prev.length === 0 || structuralChanges > prev.length / 2) {
    return [{ op: "replace", path: "/", value: next }];
  }

  const minLen = Math.min(prev.length, next.length);

  // Per-field diff for overlapping range
  for (let i = 0; i < minLen; i++) {
    const p = prev[i];
    const n = next[i];
    if (p.start_time_ms !== n.start_time_ms) {
      ops.push({ op: "replace", path: `/${i}/start_time_ms`, value: n.start_time_ms });
    }
    if (p.end_time_ms !== n.end_time_ms) {
      ops.push({ op: "replace", path: `/${i}/end_time_ms`, value: n.end_time_ms });
    }
    if (p.text !== n.text) {
      ops.push({ op: "replace", path: `/${i}/text`, value: n.text });
    }
  }

  // Handle additions at the tail
  for (let i = minLen; i < next.length; i++) {
    ops.push({ op: "add", path: `/${i}`, value: next[i] });
  }

  // Handle removals from the tail (in reverse to preserve indices)
  for (let i = prev.length - 1; i >= next.length; i--) {
    ops.push({ op: "remove", path: `/${i}` });
  }

  return ops;
}

/**
 * patch
 * Apply a patch array (produced by `diff`) to a base SubtitleCard[] snapshot.
 * Returns a new array — never mutates the base.
 */
export function patch(base: SubtitleCard[], ops: PatchOp[]): SubtitleCard[] {
  // Full-replace sentinel
  if (ops.length === 1 && ops[0].op === "replace" && ops[0].path === "/") {
    return (ops[0] as { op: "replace"; path: string; value: SubtitleCard[] }).value;
  }

  const result: SubtitleCard[] = base.map((c) => ({ ...c }));

  for (const op of ops) {
    // Parse index and optional field from path: "/42" or "/42/text"
    const parts = op.path.replace(/^\//, "").split("/");
    const idx = parseInt(parts[0], 10);
    const field = parts[1] as keyof SubtitleCard | undefined;

    if (op.op === "replace" && field !== undefined) {
      (result[idx] as Record<string, unknown>)[field] = op.value;
    } else if (op.op === "add") {
      result.splice(idx, 0, op.value as SubtitleCard);
    } else if (op.op === "remove") {
      result.splice(idx, 1);
    }
  }

  return result;
}
