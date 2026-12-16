import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const STRUT_CLASS_COLORS = {
  A: 0xe63946,
  B: 0x2a9d8f,
  C: 0x264653,
  D: 0xe9c46a,
  E: 0xf4a261,
  F: 0x8338ec,
};

export class DomeScene {
  constructor(container) {
    this.container = container;
    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100000);
    this.camera.position.set(0, 80, 200);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;

    this.scene.add(new THREE.AmbientLight(0xffffff, 0.7));
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
    dirLight.position.set(1, 2, 1);
    this.scene.add(dirLight);

    this.group = new THREE.Group();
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
    for (const child of this.group.children) {
      child.geometry.dispose();
      child.material.dispose();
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

  setDome(data, radius) {
    this.clearDome();

    const positions = new Float32Array(data.faces.length * 9);
    data.faces.forEach(([a, b, c], i) => {
      const pts = [data.vertices[a], data.vertices[b], data.vertices[c]];
      pts.forEach((p, k) => {
        positions[i * 9 + k * 3] = p[0];
        positions[i * 9 + k * 3 + 1] = p[1];
        positions[i * 9 + k * 3 + 2] = p[2];
      });
    });

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.computeVertexNormals();

    const mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({ color: 0xd9c99a, side: THREE.DoubleSide, flatShading: true })
    );
    this.group.add(mesh);

    data.edges.forEach((edge) => {
      const a = data.vertices[edge.a];
      const b = data.vertices[edge.b];
      const edgeGeom = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(...a),
        new THREE.Vector3(...b),
      ]);
      const color = STRUT_CLASS_COLORS[edge.classLabel] ?? 0x333333;
      const line = new THREE.Line(edgeGeom, new THREE.LineBasicMaterial({ color }));
      this.group.add(line);
    });

    this.camera.position.set(radius * 0.1, radius * 1.4, radius * 2.4);
    this.controls.target.set(0, 0, 0);
    this.controls.update();
  }
}
