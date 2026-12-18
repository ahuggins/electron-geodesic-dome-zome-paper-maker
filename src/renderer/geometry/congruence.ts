// Panels that are the same shape, so one template can cut them all.
import { dot, length, sub } from './vec3.ts';
import type { PanelInstance, Vec3 } from '../types.ts';

interface Outline {
  lengths: number[];
  angles: number[];
}

function outlineOf(points: Vec3[]): Outline {
  const n = points.length;
  const lengths = points.map((p, i) => length(sub(points[(i + 1) % n], p)));
  const angles = points.map((p, i) => {
    const [a, b] = [sub(points[(i + n - 1) % n], p), sub(points[(i + 1) % n], p)];
    return Math.acos(Math.max(-1, Math.min(1, dot(a, b) / (length(a) * length(b)))));
  });
  return { lengths, angles };
}

/** Whether going round one outline from some corner gives the other. */
function sameOutline(a: Outline, b: Outline, lengthTolerance: number, angleTolerance: number) {
  const n = a.lengths.length;
  for (let shift = 0; shift < n; shift++) {
    let same = true;
    for (let i = 0; i < n && same; i++) {
      const j = (i + shift) % n;
      same =
        Math.abs(a.lengths[i] - b.lengths[j]) <= lengthTolerance &&
        Math.abs(a.angles[i] - b.angles[j]) <= angleTolerance;
    }
    if (same) return true;
  }
  return false;
}

/** A, B, … Z, AA, AB, … */
export function letters(index: number): string {
  let name = '';
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26))
    name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
  return name;
}

export interface PanelGroup {
  name: string;
  /** Indexes into the panel list. */
  members: number[];
  window: boolean;
}

/**
 * Sorts panels into groups that are the same size and shape. A panel and its mirror
 * image are the same group, since a piece of card can be turned over. Window panels
 * are kept apart, as they have a hole. The largest groups come first.
 */
export function groupCongruent(panels: PanelInstance[], windows: ReadonlySet<number>) {
  interface Rep {
    outline: Outline;
    longest: number;
    group: number;
  }
  const groups: { members: number[]; window: boolean; perimeter: number }[] = [];
  const reps = new Map<string, Rep[]>();
  const bucket = (perimeter: number) => Math.round(Math.log(perimeter) / 0.01);

  panels.forEach((panel, index) => {
    const window = windows.has(panel.id);
    const forward = outlineOf(panel.vertices3d);
    // Turned over, the same corners are met in the opposite order.
    const turnedOver = outlineOf([...panel.vertices3d].reverse());
    const perimeter = forward.lengths.reduce((a, b) => a + b, 0);
    const near = [-1, 0, 1].flatMap(
      (d) => reps.get(`${panel.vertices3d.length}:${window}:${bucket(perimeter) + d}`) ?? [],
    );
    const found = near.find((rep) =>
      [forward, turnedOver].some((o) => sameOutline(o, rep.outline, 0.003 * rep.longest, 0.004)),
    );
    if (found) {
      groups[found.group].members.push(index);
      return;
    }
    const key = `${panel.vertices3d.length}:${window}:${bucket(perimeter)}`;
    groups.push({ members: [index], window, perimeter });
    reps.set(key, [
      ...(reps.get(key) ?? []),
      { outline: forward, longest: Math.max(...forward.lengths), group: groups.length - 1 },
    ]);
  });

  const ordered = groups.sort((a, b) => b.members.length - a.members.length || b.perimeter - a.perimeter);
  const types: PanelGroup[] = ordered.map(({ members, window }, i) => ({
    name: letters(i),
    members,
    window,
  }));
  const typeOf: string[] = [];
  for (const { name, members } of types) for (const m of members) typeOf[m] = name;
  return { types, typeOf };
}
