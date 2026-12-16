// A line drawing of the finished model, for the instruction page.
import { cross, dot, normalize, sub } from '../geometry/vec3.ts';
import type { Face, Vec3 } from '../types.ts';

export interface Model {
  vertices: Vec3[];
  faces: Face[];
  windows: ReadonlySet<number>;
}

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

// Seen from a little to one side and above, much like the 3D preview starts,
// and from straight overhead with the same side towards the reader.
const TURN = 0.25;
const TILT = 0.45;
const RIGHT: Vec3 = [Math.cos(TURN), 0, -Math.sin(TURN)];
const LIGHT = normalize([-0.4, 0.8, 0.6]);
const GAP = 1;

const VIEWS = [TILT, Math.PI / 2].map((tilt) => {
  const towardsViewer: Vec3 = [
    Math.sin(TURN) * Math.cos(tilt),
    Math.sin(tilt),
    Math.cos(TURN) * Math.cos(tilt),
  ];
  return { towardsViewer, up: cross(towardsViewer, RIGHT) };
});

/**
 * SVG polygons showing the model from the front and from above, side by side at
 * one scale, as large as fits in the box and centred in it.
 */
export function drawModel(model: Model, box: Box) {
  const views = VIEWS.map(({ towardsViewer, up }) => {
    const flat = model.vertices.map((v) => [dot(v, RIGHT), -dot(v, up)]);
    const [xs, ys] = [0, 1].map((i) => flat.map((p) => p[i]));
    const [minX, minY] = [Math.min(...xs), Math.min(...ys)];
    return { towardsViewer, flat, minX, minY, width: Math.max(...xs) - minX, height: Math.max(...ys) - minY };
  });

  const across = views.reduce((sum, view) => sum + view.width, 0);
  const gaps = GAP * (views.length - 1);
  const scale = Math.min((box.width - gaps) / across, box.height / Math.max(...views.map((v) => v.height)));
  let left = box.x + (box.width - gaps - across * scale) / 2;

  return views
    .map((view) => {
      const top = box.y + (box.height - view.height * scale) / 2;
      const points = view.flat.map(
        ([x, y]) =>
          `${(left + (x - view.minX) * scale).toFixed(3)},${(top + (y - view.minY) * scale).toFixed(3)}`,
      );
      left += view.width * scale + GAP;
      return drawFaces(model, points, view.towardsViewer);
    })
    .join('\n');
}

function drawFaces({ vertices, faces, windows }: Model, points: string[], towardsViewer: Vec3) {
  const middle = [0, 1, 2].map((i) => vertices.reduce((sum, v) => sum + v[i], 0) / vertices.length) as Vec3;
  const sides = faces.map((face, index) => {
    const [a, b, c] = face.map((v) => vertices[v]);
    let normal = normalize(cross(sub(b, a), sub(c, a)));
    if (dot(normal, sub(a, middle)) < 0) normal = [-normal[0], -normal[1], -normal[2]];
    return { face, index, normal, front: dot(normal, towardsViewer) > 0 };
  });

  // Every shape bulges outwards, so the far side first and then the near side
  // puts each face over whatever it hides.
  return sides
    .sort((p, q) => Number(p.front) - Number(q.front))
    .map(({ face, index, normal, front }) => {
      const shade = Math.round(200 + 50 * Math.max(0, dot(normal, LIGHT)));
      const glazed = windows.has(index);
      const fill = glazed ? '#b5dcec' : `rgb(${shade},${shade},${shade})`;
      // Windows on the near side let the inside show through.
      const opacity = glazed && front ? ' fill-opacity="0.5"' : '';
      return `<polygon points="${face.map((v) => points[v]).join(' ')}" fill="${fill}"${opacity} stroke="black" stroke-width="0.02" stroke-linejoin="round" />`;
    })
    .join('\n');
}
