import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { Solid, Vec3 } from '../types.ts';

// Class A takes the first colour and so on, repeating past F.
const STRUT_CLASS_COLORS = [0xe63946, 0x2a9d8f, 0x264653, 0xe9c46a, 0xf4a261, 0x8338ec];

export class DomeScene {
  private container: HTMLElement;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100000);
  private renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  private controls: OrbitControls;
  private group = new THREE.Group();
  private resizeObserver: ResizeObserver;
  private frame = 0;
  private data?: Solid;
  /** The size of the shape the camera was last set for. */
  private framedSize?: number;
  private windows: ReadonlySet<number> = new Set();
  private raycaster = new THREE.Raycaster();
  private pressedAt?: { x: number; y: number };
  /** Called with a face's index when it is clicked. */
  onPanelClick?: (face: number) => void;

  constructor(container: HTMLElement) {
    this.container = container;
    this.camera.position.set(0, 80, 200);

    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.addEventListener('change', () => this.requestRender());

    this.scene.add(new THREE.AmbientLight(0xffffff, 0.7));
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
    dirLight.position.set(1, 2, 1);
    this.scene.add(dirLight);

    this.scene.add(this.group);

    const canvas = this.renderer.domElement;
    canvas.addEventListener('webglcontextrestored', () => this.requestRender());
    canvas.addEventListener('pointerdown', (e) => {
      this.pressedAt = e.button === 0 ? { x: e.clientX, y: e.clientY } : undefined;
    });
    canvas.addEventListener('pointerup', (e) => {
      // A drag turns the model, so only a press that stayed put is a click.
      const from = this.pressedAt;
      if (!from || Math.hypot(e.clientX - from.x, e.clientY - from.y) > 4) return;
      const face = this.faceAt(e);
      if (face !== undefined) this.onPanelClick?.(face);
    });
    canvas.addEventListener('pointermove', (e) => {
      canvas.style.cursor = e.buttons === 0 && this.faceAt(e) !== undefined ? 'pointer' : 'grab';
    });

    this.resize();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.requestRender();
  }

  resize() {
    const { clientWidth, clientHeight } = this.container;
    if (!clientWidth || !clientHeight) return;
    this.camera.aspect = clientWidth / clientHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(clientWidth, clientHeight);
    this.requestRender();
  }

  private faceAt({ clientX, clientY }: PointerEvent): number | undefined {
    const box = this.renderer.domElement.getBoundingClientRect();
    const pointer = new THREE.Vector2(
      ((clientX - box.left) / box.width) * 2 - 1,
      1 - ((clientY - box.top) / box.height) * 2,
    );
    this.raycaster.setFromCamera(pointer, this.camera);
    const meshes = this.group.children.filter((child) => child instanceof THREE.Mesh);
    return this.raycaster.intersectObjects(meshes, false)[0]?.object.userData.face;
  }

  /**
   * Draws one frame soon. Nothing is drawn while the picture is still, which
   * spares the graphics chip. While the view is gliding to a stop, each update
   * reports a change and so asks for the next frame.
   */
  private requestRender() {
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
    });
  }

  clearDome() {
    for (const child of this.group.children as (THREE.Mesh | THREE.Line)[]) {
      child.geometry.dispose();
      (child.material as THREE.Material).dispose();
    }
    this.group.clear();
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.resizeObserver.disconnect();
    this.controls.dispose();
    this.clearDome();
    this.renderer.dispose();
    // Hand the graphics context back now; hot reload would otherwise pile them up.
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }

  /**
   * Shows a new shape. The first one is framed; after that the view stays where the user
   * left it, only moving in or out so the shape keeps the same size on screen. That way
   * changing an option shows the same angle, which makes the options easy to compare.
   */
  setDome(data: Solid, radius: number) {
    this.data = data;
    this.draw();

    const size = Math.max(radius, ...data.vertices.map((v) => Math.hypot(...v)));
    if (this.framedSize === undefined) {
      this.camera.position.set(size * 0.1, size * 1.4, size * 2.4);
      this.controls.target.set(0, 0, 0);
    } else {
      const away = this.camera.position.clone().sub(this.controls.target);
      this.camera.position.copy(this.controls.target).addScaledVector(away, size / this.framedSize);
    }
    this.framedSize = size;
    this.controls.update();
  }

  /** Changes which faces are glazed, leaving the view where it is. */
  setWindows(windows: ReadonlySet<number>) {
    this.windows = windows;
    this.draw();
  }

  private addLoop(points: Vec3[], color: number) {
    const geometry = new THREE.BufferGeometry().setFromPoints(points.map((p) => new THREE.Vector3(...p)));
    this.group.add(new THREE.LineLoop(geometry, new THREE.LineBasicMaterial({ color })));
  }

  private draw() {
    this.requestRender();
    this.clearDome();
    const data = this.data;
    if (!data) return;

    // One mesh per panel, so a click can tell which panel it landed on.
    data.faces.forEach((face, index) => {
      const glazed = this.windows.has(index);
      const corners = face.map((v) => data.vertices[v]);

      // Fan the face into triangles.
      const positions = corners.slice(2).flatMap((p, i) => [corners[0], corners[i + 1], p].flat());
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.computeVertexNormals();

      const material = new THREE.MeshStandardMaterial({
        color: glazed ? 0x7ec8e3 : 0xd9c99a,
        side: THREE.DoubleSide,
        flatShading: true,
        transparent: glazed,
        opacity: glazed ? 0.3 : 1,
        depthWrite: !glazed,
        roughness: glazed ? 0.15 : 1,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.userData.face = index;
      this.group.add(mesh);

      if (glazed) {
        // A frame just inside the panel's edges.
        const centre = [0, 1, 2].map((i) => corners.reduce((sum, c) => sum + c[i], 0) / corners.length);
        this.addLoop(
          corners.map((c) => c.map((n, i) => n + (centre[i] - n) * 0.15) as Vec3),
          0xffffff,
        );
      }
    });

    data.edges.forEach((edge) => {
      const color = STRUT_CLASS_COLORS[(edge.classLabel.charCodeAt(0) - 65) % STRUT_CLASS_COLORS.length];
      this.addLoop([data.vertices[edge.a], data.vertices[edge.b]], color);
    });
  }
}
