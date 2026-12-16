import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { Solid } from '../types.ts';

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

  constructor(container: HTMLElement) {
    this.container = container;
    this.camera.position.set(0, 80, 200);

    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;

    this.scene.add(new THREE.AmbientLight(0xffffff, 0.7));
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
    dirLight.position.set(1, 2, 1);
    this.scene.add(dirLight);

    this.scene.add(this.group);

    this.resize();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this._animate();
  }

  resize() {
    const { clientWidth, clientHeight } = this.container;
    if (!clientWidth || !clientHeight) return;
    this.camera.aspect = clientWidth / clientHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(clientWidth, clientHeight);
  }

  _animate() {
    this.frame = requestAnimationFrame(() => this._animate());
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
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
    this.renderer.domElement.remove();
  }

  setDome(data: Solid, radius: number) {
    this.clearDome();

    // Fan each face into triangles.
    const positions = new Float32Array(
      data.faces.flatMap((face) =>
        face.slice(2).flatMap((v, i) => [face[0], face[i + 1], v].flatMap((k) => data.vertices[k])),
      ),
    );

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.computeVertexNormals();

    const mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({ color: 0xd9c99a, side: THREE.DoubleSide, flatShading: true }),
    );
    this.group.add(mesh);

    data.edges.forEach((edge) => {
      const a = data.vertices[edge.a];
      const b = data.vertices[edge.b];
      const edgeGeom = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(...a),
        new THREE.Vector3(...b),
      ]);
      const color = STRUT_CLASS_COLORS[(edge.classLabel.charCodeAt(0) - 65) % STRUT_CLASS_COLORS.length];
      const line = new THREE.Line(edgeGeom, new THREE.LineBasicMaterial({ color }));
      this.group.add(line);
    });

    const size = Math.max(radius, ...data.vertices.map((v) => Math.hypot(...v)));
    this.camera.position.set(size * 0.1, size * 1.4, size * 2.4);
    this.controls.target.set(0, 0, 0);
    this.controls.update();
  }
}
