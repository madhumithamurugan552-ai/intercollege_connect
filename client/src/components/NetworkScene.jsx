import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

const connections = [
  [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6],
  [1, 2], [1, 5], [2, 6], [3, 4], [3, 5], [4, 6]
];

function addBox(parent, geometry, material, position, scale) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  if (scale) mesh.scale.set(...scale);
  parent.add(mesh);
  return mesh;
}

function createCampus(group, geometry, materials) {
  const campus = new THREE.Group();
  campus.position.set(-1.75, 0.9, 0.05);
  campus.rotation.y = -0.18;

  addBox(campus, geometry.box, materials.pages, [0, -0.18, 0], [0.62, 0.44, 0.45]);
  addBox(campus, geometry.box, materials.cover, [0, 0.08, 0], [0.82, 0.12, 0.58]);
  addBox(campus, geometry.box, materials.pages, [0, 0.35, 0], [0.5, 0.42, 0.38]);
  addBox(campus, geometry.box, materials.cover, [0, 0.59, 0], [0.86, 0.11, 0.62]);

  for (const x of [-0.27, -0.09, 0.09, 0.27]) {
    const column = new THREE.Mesh(geometry.column, materials.accent);
    column.position.set(x, 0.33, 0.2);
    campus.add(column);
  }

  const roof = new THREE.Mesh(geometry.roof, materials.accent);
  roof.position.set(0, 0.76, 0);
  roof.rotation.y = Math.PI / 4;
  campus.add(roof);

  group.add(campus);
  return campus;
}

function createBook(group, geometry, materials) {
  const book = new THREE.Group();
  book.position.set(1.82, 0.72, 0.4);
  book.rotation.set(0.18, -0.28, -0.18);

  addBox(book, geometry.box, materials.cover, [-0.22, 0, 0], [0.42, 0.56, 0.08]);
  addBox(book, geometry.box, materials.cover, [0.22, 0, 0], [0.42, 0.56, 0.08]);
  addBox(book, geometry.box, materials.pages, [-0.21, 0, 0.055], [0.34, 0.47, 0.045]);
  addBox(book, geometry.box, materials.pages, [0.21, 0, 0.055], [0.34, 0.47, 0.045]);

  group.add(book);
  return book;
}

function createDocument(group, geometry, materials) {
  const document = new THREE.Group();
  document.position.set(-1.88, -0.78, 0.42);
  document.rotation.set(-0.15, 0.25, 0.12);

  addBox(document, geometry.box, materials.cover, [0, 0, -0.035], [0.49, 0.69, 0.05]);
  addBox(document, geometry.box, materials.pages, [0, 0, 0], [0.45, 0.65, 0.045]);
  for (const [y, width] of [[0.15, 0.29], [0.04, 0.31], [-0.08, 0.27], [-0.2, 0.2]]) {
    addBox(document, geometry.box, materials.rule, [0, y, 0.03], [width, 0.018, 0.008]);
  }

  const fold = new THREE.Mesh(geometry.fold, materials.accent);
  fold.position.set(0.16, 0.26, 0.032);
  fold.rotation.z = Math.PI / 4;
  document.add(fold);

  group.add(document);
  return document;
}

export default function NetworkScene() {
  const hostRef = useRef(null);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: window.innerWidth >= 680,
        powerPreference: 'low-power'
      });
    } catch (error) {
      console.error('Unable to initialize the landing-page 3D scene:', error);
      setUnavailable(true);
      return undefined;
    }

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
    camera.position.set(0, 0, 8.6);
    const network = new THREE.Group();
    scene.add(network);

    const geometries = {
      box: new THREE.BoxGeometry(1, 1, 1),
      column: new THREE.CylinderGeometry(0.025, 0.035, 0.33, 8),
      fold: new THREE.ConeGeometry(0.09, 0.16, 3),
      node: new THREE.SphereGeometry(0.065, 12, 10),
      roof: new THREE.ConeGeometry(0.48, 0.24, 4),
      orbit: new THREE.TorusGeometry(2.35, 0.006, 4, 120)
    };
    const materials = {
      accent: new THREE.MeshStandardMaterial({ color: '#A84240', emissive: '#6e2625', emissiveIntensity: 0.45, roughness: 0.42 }),
      cover: new THREE.MeshStandardMaterial({ color: '#A84240', emissive: '#481817', emissiveIntensity: 0.22, roughness: 0.5 }),
      node: new THREE.MeshBasicMaterial({ color: '#A84240' }),
      pages: new THREE.MeshStandardMaterial({ color: '#fff9f8', roughness: 0.72 }),
      rule: new THREE.MeshBasicMaterial({ color: '#C87C79' }),
      line: new THREE.LineDashedMaterial({ color: '#C87C79', dashSize: 0.11, gapSize: 0.09, transparent: true, opacity: 0.72 }),
      orbit: new THREE.MeshBasicMaterial({ color: '#C87C79', transparent: true, opacity: 0.25 })
    };

    const glowCanvas = document.createElement('canvas');
    glowCanvas.width = 64;
    glowCanvas.height = 64;
    const glowContext = glowCanvas.getContext('2d');
    const glow = glowContext.createRadialGradient(32, 32, 2, 32, 32, 32);
    glow.addColorStop(0, 'rgba(168, 66, 64, 0.58)');
    glow.addColorStop(1, 'rgba(168, 66, 64, 0)');
    glowContext.fillStyle = glow;
    glowContext.fillRect(0, 0, 64, 64);
    const glowTexture = new THREE.CanvasTexture(glowCanvas);
    const glowMaterial = new THREE.SpriteMaterial({ map: glowTexture, transparent: true, depthWrite: false });

    scene.add(new THREE.AmbientLight('#ffffff', 2.2));
    const keyLight = new THREE.PointLight('#f0b2aa', 17, 18);
    keyLight.position.set(1.5, 3.5, 5);
    scene.add(keyLight);

    const positions = [
      [0, 0, 0], [-2.35, 1.35, -0.08], [2.35, 1.25, -0.16],
      [-2.4, -1.25, -0.1], [2.35, -1.35, -0.08],
      [0, 2.05, -0.4], [0, -2.05, -0.3]
    ];
    const nodeGeometry = geometries.node;
    const nodeMaterial = materials.node;

    positions.forEach(([x, y, z], index) => {
      const node = new THREE.Mesh(nodeGeometry, nodeMaterial);
      node.position.set(x, y, z);
      node.scale.setScalar(index === 0 ? 1.45 : 1);
      network.add(node);

      const halo = new THREE.Sprite(glowMaterial);
      halo.position.set(x, y, z - 0.02);
      halo.scale.setScalar(index === 0 ? 0.8 : 0.52);
      network.add(halo);
    });

    const lineVertices = connections.flatMap(([from, to]) => [...positions[from], ...positions[to]]);
    const linkGeometry = new THREE.BufferGeometry();
    linkGeometry.setAttribute('position', new THREE.Float32BufferAttribute(lineVertices, 3));
    const links = new THREE.LineSegments(linkGeometry, materials.line);
    links.computeLineDistances();
    network.add(links);

    const orbitA = new THREE.Mesh(geometries.orbit, materials.orbit);
    orbitA.rotation.set(0.95, 0.16, -0.22);
    orbitA.scale.set(1.16, 0.56, 1);
    network.add(orbitA);
    const orbitB = new THREE.Mesh(geometries.orbit, materials.orbit);
    orbitB.rotation.set(0.58, -0.3, 0.37);
    orbitB.scale.set(0.84, 0.46, 1);
    network.add(orbitB);

    const campus = createCampus(network, geometries, materials);
    const book = createBook(network, geometries, materials);
    const documentObject = createDocument(network, geometries, materials);
    const floaters = [
      { object: campus, y: campus.position.y, phase: 0 },
      { object: book, y: book.position.y, phase: 1.8 },
      { object: documentObject, y: documentObject.position.y, phase: 3.4 }
    ];

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0xffffff, 0);
    renderer.domElement.className = 'network-webgl';
    renderer.domElement.setAttribute('aria-hidden', 'true');
    host.appendChild(renderer.domElement);

    let isVisible = false;
    let frame = 0;
    let lastFrame = 0;
    const pointer = { x: 0, y: 0 };
    const resize = () => {
      const { width, height } = host.getBoundingClientRect();
      if (!width || !height) return;
      const mobile = window.innerWidth < 680;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1 : 1.5));
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.position.z = mobile ? 9.5 : width < 960 ? 9.2 : 8.6;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    };

    const draw = (timestamp) => {
      frame = 0;
      if (!isVisible || document.hidden) return;
      const delta = lastFrame ? Math.min((timestamp - lastFrame) / 1000, 0.05) : 0;
      lastFrame = timestamp;
      network.rotation.y += delta * 0.075;
      network.rotation.x += (pointer.y * 0.12 - network.rotation.x) * Math.min(delta * 2.4, 1);
      network.rotation.y += (pointer.x * 0.22 - network.rotation.y) * Math.min(delta * 1.2, 1);
      const elapsed = timestamp / 1000;
      floaters.forEach(({ object, y, phase }) => {
        object.position.y = y + Math.sin(elapsed * 0.72 + phase) * 0.07;
      });
      materials.line.dashOffset -= delta * 0.08;
      renderer.render(scene, camera);
      if (!reducedMotion) frame = window.requestAnimationFrame(draw);
    };

    const start = () => {
      if (!isVisible || document.hidden || frame) return;
      if (reducedMotion) draw(performance.now());
      else frame = window.requestAnimationFrame(draw);
    };
    const stop = () => {
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
      lastFrame = 0;
    };
    const onPointerMove = (event) => {
      const bounds = host.getBoundingClientRect();
      pointer.x = ((event.clientX - bounds.left) / bounds.width) * 2 - 1;
      pointer.y = 1 - ((event.clientY - bounds.top) / bounds.height) * 2;
      if (reducedMotion && isVisible) {
        network.rotation.y = pointer.x * 0.22;
        network.rotation.x = pointer.y * 0.12;
        renderer.render(scene, camera);
      }
    };
    const onPointerLeave = () => {
      pointer.x = 0;
      pointer.y = 0;
    };
    const onVisibilityChange = () => document.hidden ? stop() : start();

    const observer = new IntersectionObserver(([entry]) => {
      isVisible = entry.isIntersecting;
      isVisible ? start() : stop();
    }, { threshold: 0.05 });
    observer.observe(host);
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(host);
    host.addEventListener('pointermove', onPointerMove, { passive: true });
    host.addEventListener('pointerleave', onPointerLeave);
    document.addEventListener('visibilitychange', onVisibilityChange);
    resize();

    return () => {
      stop();
      observer.disconnect();
      resizeObserver.disconnect();
      host.removeEventListener('pointermove', onPointerMove);
      host.removeEventListener('pointerleave', onPointerLeave);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      const disposedGeometries = new Set();
      const disposedMaterials = new Set();
      scene.traverse((object) => {
        if (object.geometry && !disposedGeometries.has(object.geometry)) {
          disposedGeometries.add(object.geometry);
          object.geometry.dispose();
        }
        const objectMaterials = Array.isArray(object.material) ? object.material : [object.material];
        objectMaterials.forEach((material) => {
          if (material && !disposedMaterials.has(material)) {
            disposedMaterials.add(material);
            material.dispose();
          }
        });
      });
      glowTexture.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return (
    <div
      ref={hostRef}
      className={`network-canvas${unavailable ? ' network-canvas-fallback' : ''}`}
      role="img"
      aria-label="Interactive 3D network connecting college campuses, a book, and study documents"
    >
      {unavailable && <span className="network-fallback-label">A network of campuses, knowledge, and opportunity</span>}
    </div>
  );
}