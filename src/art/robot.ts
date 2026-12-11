import {
  AmbientLight,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Group,
  HemisphereLight,
  LineSegments,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshPhongMaterial,
  OrthographicCamera,
  PlaneGeometry,
  RingGeometry,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  TubeGeometry,
  Vector3,
  WebGLRenderer,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  baseX,
  baseZ,
  linkA,
  linkB,
  shoulderY,
  pathAt,
  poseAt,
} from './kinematics';

type Point = [number, number, number];
export type View = 'iso' | 'front' | 'top';
const PI = Math.PI;
const vec = (a: Point) => new Vector3(...a);
const cubeSize = 0.36;

export function mountRobot(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
  });
  const scene = new Scene();
  const camera = new OrthographicCamera(-3.35, 3.35, 1.7, -1.7, 0.1, 60);
  const geos = new Set<BufferGeometry>();
  const mats = new Set<Material>();
  const own = <T extends Material>(m: T) => {
    mats.add(m);
    return m;
  };
  const solid = (hex: string, shininess = 32, specular = '#303536') =>
    own(new MeshPhongMaterial({ color: hex, specular, shininess }));
  const bright = (hex: string) => own(new MeshBasicMaterial({ color: hex }));
  const ceramic = solid('#d4dede', 46, '#888f97'),
    aluminum = solid('#939f9e', 55, '#a8b5c0');
  const dark = solid('#252e32', 28, '#303439'),
    rubber = solid('#101618', 15, '#15191d'),
    black = solid('#1b2225', 35);
  const groups = (host: Group | Scene, pos: Point) => {
    const group = new Group();
    group.position.set(...pos);
    host.add(group);
    return group;
  };
  const mesh = (
    host: Group | Scene,
    g: BufferGeometry,
    m: Material,
    p: Point,
  ) => {
    geos.add(g);
    const part = new Mesh(g, m);
    part.position.set(...p);
    host.add(part);
    return part;
  };
  const box = (
    host: Group | Scene,
    m: Material,
    p: Point,
    b: Point,
    round = 0,
  ) =>
    mesh(
      host,
      round ? new RoundedBoxGeometry(...b, 2, round) : new BoxGeometry(...b),
      m,
      p,
    );
  const cyl = (
    host: Group,
    m: Material,
    p: Point,
    r: number,
    h: number,
    axis: 'y' | 'z' | 'x' = 'y',
    n = 32,
  ) => {
    const obj = mesh(host, new CylinderGeometry(r, r, h, n), m, p);
    if (axis === 'z') obj.rotation.x = PI / 2;
    if (axis === 'x') obj.rotation.z = PI / 2;
    return obj;
  };
  const tube = (
    host: Scene | Group,
    points: Point[],
    r: number,
    m: Material,
  ) => {
    const curve = new CatmullRomCurve3(points.map(vec));
    return mesh(host, new TubeGeometry(curve, 40, r, 7, false), m, [0, 0, 0]);
  };
  const plane = (
    host: Group,
    g: BufferGeometry,
    m: Material,
    x: number,
    y: number,
    z: number,
  ) => {
    const plane = mesh(host, g, m, [x, y, z]);
    plane.rotation.x = -PI / 2;
    return plane;
  };
  const bulb = (p: Point, level: number, color: string) => {
    const light = new DirectionalLight(color, level);
    light.position.set(...p);
    scene.add(light);
  };
  scene.add(
    new HemisphereLight(0xe7f7ff, 0x546362, 1.15),
    new AmbientLight(0xf5f7ff, 0.24),
  );
  bulb([-4, 7, 4], 1.8, '#fbf9f3');
  bulb([1, 3, -4], 2.1, '#b9ece1');
  bulb([5, 1, 2], 0.42, '#e6e5ff');

  // Fade around the work area in world space. A second fade keeps the grid
  // from revealing the canvas edges, even when rotated or viewed from above.
  const gridPoints: Vector3[] = [];
  for (let i = -9; i <= 9; i++) {
    const d = i * 0.4;
    gridPoints.push(
      new Vector3(d, 0, -4),
      new Vector3(d, 0, 4),
      new Vector3(-4, 0, d),
      new Vector3(4, 0, d),
    );
  }
  const grid = new BufferGeometry().setFromPoints(gridPoints);
  geos.add(grid);
  const gridMat = own(
    new ShaderMaterial({
      uniforms: { tint: { value: new Color(0x91b0ab) } },
      vertexShader: `
        varying vec2 floorPos, screenPos;
        void main() {
          floorPos = position.xz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          screenPos = gl_Position.xy / gl_Position.w;
        }`,
      fragmentShader: `
        uniform vec3 tint;
        varying vec2 floorPos, screenPos;
        void main() {
          float radius = length(floorPos * vec2(1.0, 1.35));
          float weight = 1.0 - smoothstep(1.45, 3.8, radius);
          vec2 edge = 1.0 - smoothstep(vec2(0.68), vec2(0.99), abs(screenPos));
          gl_FragColor = vec4(tint, 0.135 * weight * edge.x * edge.y);
          #include <colorspace_fragment>
        }`,
      transparent: true,
      depthWrite: false,
    }),
  );
  scene.add(new LineSegments(grid, gridMat));
  const tex = document.createElement('canvas');
  tex.width = tex.height = 128;
  const ctx = tex.getContext('2d')!;
  const shade = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  shade.addColorStop(0, '#000e');
  shade.addColorStop(0.46, '#0006');
  shade.addColorStop(0.88, '#0000');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 128, 128);
  const texture = new CanvasTexture(tex);
  const shadow = (host: Group, x: number, z: number, size: number) => {
    const mat = own(
      new MeshBasicMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
      }),
    );
    return plane(host, new PlaneGeometry(size, size), mat, x, 0.01, z);
  };
  function robot(side: -1 | 1, accent: string, block: string) {
    const glow = bright(accent),
      dot = bright('#e6fbf5');
    const parts = groups(scene, [0, 0, 0]);
    const mount = groups(parts, [baseX * side, 0, baseZ]);
    mount.scale.x = -side;
    shadow(parts, baseX * side, baseZ, 1.78);
    // Anchor plate, drive unit, and bearing collar.
    box(mount, black, [0, 0.06, 0], [0.79, 0.12, 0.76], 0.045);
    cyl(mount, dark, [0, 0.15, 0], 0.345, 0.12);
    cyl(mount, aluminum, [0, 0.219, 0], 0.306, 0.03);
    cyl(mount, glow, [0, 0.246, 0], 0.294, 0.022);
    for (const x of [-0.32, 0.32])
      for (const z of [-0.3, 0.3])
        cyl(mount, aluminum, [x, 0.126, z], 0.031, 0.027, 'y', 6);
    const yaw = groups(mount, [0, 0, 0]);
    cyl(yaw, ceramic, [0, 0.356, 0], 0.29, 0.19);
    box(yaw, ceramic, [0, 0.49, 0], [0.49, 0.39, 0.445], 0.075);
    const joint = (host: Group, r: number, z: number) => {
      cyl(host, dark, [0, 0, 0], r, z, 'z');
      for (const face of [-1, 1]) {
        const cover = groups(host, [0, 0, face * z * 0.5]);
        cover.scale.z = face;
        cyl(cover, ceramic, [0, 0, 0], r * 0.97, 0.06, 'z');
        cyl(cover, aluminum, [0, 0, 0.038], r * 0.76, 0.028, 'z');
        cyl(cover, black, [0, 0, 0.063], r * 0.676, 0.034, 'z');
        cyl(cover, glow, [0, 0, 0.082], r * 0.5, 0.006, 'z');
        cyl(cover, dark, [0, 0, 0.088], r * 0.425, 0.013, 'z');
        cyl(cover, rubber, [0, 0, 0.098], r * 0.15, 0.012, 'z', 6);
      }
    };
    const upper = groups(yaw, [0, shoulderY, 0]);
    joint(upper, 0.25, 0.48);
    const forearm = groups(upper, [linkA, 0, 0]);
    joint(forearm, 0.222, 0.41);
    const wrist = groups(forearm, [linkB, 0, 0]);
    joint(wrist, 0.169, 0.31);
    function beam(g: Group, length: number, w: number) {
      box(g, ceramic, [length / 2, 0, 0], [length - 0.11, w, w * 0.96], 0.073);
      for (const f of [-1, 1]) {
        box(
          g,
          aluminum,
          [length * 0.5, 0, f * w * 0.478],
          [length - 0.545, w * 0.48, 0.025],
          0.012,
        );
        box(
          g,
          dark,
          [length * 0.5, 0, f * (w * 0.478 + 0.012)],
          [length - 0.6, w * 0.39, 0.026],
          0.012,
        );
        box(
          g,
          black,
          [length * 0.5, 0, f * (w * 0.478 + 0.026)],
          [length - 0.69, w * 0.28, 0.012],
          0.005,
        );
        box(
          g,
          glow,
          [length * 0.29, 0, f * (w * 0.478 + 0.034)],
          [0.095, 0.019, 0.008],
        );
        for (let i = 0; i < 5; i++)
          box(
            g,
            aluminum,
            [length * 0.642 + i * 0.032, 0, f * (w * 0.478 + 0.034)],
            [0.011, 0.064, 0.007],
          );
      }
      tube(
        g,
        [
          [0.08, w * 0.3, 0],
          [0.24, w * 0.76, 0],
          [length * 0.45, w * 0.8, 0],
          [length - 0.235, w * 0.79, 0],
          [length - 0.115, w * 0.22, 0],
        ],
        0.028,
        rubber,
      );
      for (const x of [0.3, length - 0.32])
        box(g, dark, [x, w * 0.62, 0], [0.056, w * 0.31, 0.095], 0.014);
    }
    beam(upper, linkA, 0.335);
    beam(forearm, linkB, 0.274);
    cyl(wrist, ceramic, [0, -0.17, 0], 0.148, 0.24);
    cyl(wrist, black, [0, -0.294, 0], 0.157, 0.1);
    cyl(wrist, glow, [0, -0.349, 0], 0.148, 0.013);
    cyl(wrist, aluminum, [0, -0.38, 0], 0.146, 0.044);
    const grip = groups(wrist, [0, -0.403, 0]);
    box(grip, dark, [0, -0.077, 0], [0.49, 0.16, 0.215], 0.024);
    box(grip, rubber, [0, -0.15, 0], [0.51, 0.04, 0.185]);
    box(grip, glow, [0, -0.073, 0.112], [0.112, 0.019, 0.008]);
    const fingers = [-1, 1].map((f) => {
      const finger = groups(grip, [0, 0, 0]);
      box(finger, aluminum, [0, -0.215, 0], [0.064, 0.17, 0.132], 0.012);
      box(finger, dark, [0, -0.394, 0], [0.067, 0.222, 0.125], 0.01);
      box(
        finger,
        rubber,
        [-f * 0.037, -0.428, 0],
        [0.022, 0.133, 0.123],
        0.006,
      );
      return finger;
    });
    const cube = box(
      parts,
      solid(block, 21, '#3c3430'),
      [0, 0, 0],
      [cubeSize, cubeSize, cubeSize],
      0.02,
    );
    const contact = shadow(parts, 0, 0, 0.8);
    // Target footprints and the two planned trajectories.
    for (const t of [0, 1]) {
      const [x, , z] = pathAt(t, side);
      const m = own(
        new MeshBasicMaterial({
          color: accent,
          transparent: true,
          opacity: 0.54,
          side: DoubleSide,
        }),
      );
      plane(parts, new RingGeometry(0.315, 0.326, 48), m, x, 0.012, z);
      plane(
        parts,
        new CircleGeometry(0.295, 48),
        own(
          new MeshBasicMaterial({
            color: accent,
            transparent: true,
            opacity: 0.05,
          }),
        ),
        x,
        0.009,
        z,
      );
    }
    const arc = Array.from({ length: 32 }, (_, i) => pathAt(i / 31, side));
    tube(
      parts,
      arc,
      0.008,
      own(
        new MeshBasicMaterial({
          color: accent,
          opacity: 0.76,
          transparent: true,
        }),
      ),
    );
    for (let i = 1; i < 18; i++) {
      const k = i / 18;
      mesh(
        parts,
        new SphereGeometry(i % 3 === 0 ? 0.021 : 0.013, 8, 6),
        i % 3 === 0 ? dot : glow,
        pathAt(k, side),
      );
    }
    const move = (u: number) => {
      const pose = poseAt(u, side);
      const { x, y, z, open, shoulder, elbow } = pose;
      cube.position.set(x, y, z);
      contact.position.set(x, 0.008, z);
      contact.material.opacity = 0.84 - y * 0.57;
      yaw.rotation.y = pose.yaw;
      upper.rotation.z = shoulder;
      forearm.rotation.z = elbow;
      wrist.rotation.z = -shoulder - elbow;
      grip.rotation.y = -yaw.rotation.y;
      fingers.forEach(
        (finger, i) =>
          (finger.position.x = (i ? 1 : -1) * (0.224 + 0.084 * open)),
      );
    };
    return { parts, move, side };
  }
  const left = robot(-1, '#a4e2c0', '#f0a557');
  const right = robot(1, '#b0beff', '#a3a5ee');
  const views = { iso: [-0.34, 0.34], front: [0, 0.066], top: [0, 1.569] };
  let bearing = views.iso[0],
    elevation = views.iso[1],
    frame = 0.26;
  let aspect = 2;
  let panelWidth = 0,
    viewportWidth = 0,
    viewportHeight = 0;
  // Two synchronized viewpoints leave space for the introduction on wide
  // screens. Both use the same WebGL context and the same world coordinates.
  renderer.autoClear = false;
  const draw = () => {
    left.move(frame);
    right.move(frame);
    // Project the work envelope, not the moving joints, to avoid changing
    // magnification during playback. Side views need room for both bases.
    const s = Math.sin(elevation),
      c = Math.cos(elevation);
    const x = Math.abs(Math.sin(bearing)),
      z = Math.cos(bearing);
    const center = 1.28 * c * c;
    const mount = baseX * x + 0.9,
      offset = (baseZ - 0.03) * z;
    const near = Math.max(mount + offset, 1.23 * x + 0.91 * z + 0.4);
    const high =
      (shoulderY + linkA) * c + (1.95 * x + Math.abs(offset)) * s + 0.33;
    // Each arm fits in a 3.64-unit vertical frame about its own workspace.
    const hh = panelWidth
      ? 1.82
      : Math.max(
          1.62,
          3.4 / aspect,
          center + near * s,
          (mount - offset) * s - center,
          high - center,
        );
    camera.left = -(camera.right =
      hh * (panelWidth ? panelWidth / viewportHeight : aspect));
    camera.bottom = -(camera.top = hh);
    const focus = new Vector3(0, 1.28 * c, 0.03);
    camera.position
      .set(Math.sin(bearing) * c, s, z * c)
      .multiplyScalar(14)
      .add(focus);
    camera.lookAt(focus);
    camera.updateProjectionMatrix();
    renderer.clear();
    if (!panelWidth) {
      renderer.render(scene, camera);
      return;
    }
    const w = viewportWidth,
      h = viewportHeight;
    renderer.setScissorTest(true);
    for (const arm of [left, right]) {
      left.parts.visible = arm === left;
      right.parts.visible = arm === right;
      const x = arm === left ? 0 : w - panelWidth;
      renderer.setViewport(x, 0, panelWidth, h);
      renderer.setScissor(x, 0, panelWidth, h);
      // Translate after lookAt to keep both camera orientations identical.
      camera.position.x += arm.side * 1.36;
      renderer.render(scene, camera);
      camera.position.x -= arm.side * 1.36;
    }
    left.parts.visible = right.parts.visible = true;
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, w, h);
  };
  return {
    resize(width: number, height: number) {
      if (!width || !height) return;
      viewportWidth = width;
      viewportHeight = height;
      aspect = width / height;
      panelWidth = aspect > 3 ? Math.floor(width * 0.32) : 0;
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      renderer.setSize(width, height, false);
      draw();
    },
    basis() {
      const origin = new Vector3(0, 0, 0).project(camera);
      return [
        [1, 0, 0],
        [0, 1, 0],
        [0, 0, 1],
      ].map(([x, y, z]) => {
        const a = new Vector3(x, y, z).project(camera).sub(origin);
        return [a.x * camera.right, -a.y * camera.top];
      });
    },
    setTime(u: number) {
      frame = u;
      draw();
    },
    view(id: View) {
      [bearing, elevation] = views[id];
      draw();
    },
    orbit(x: number, y: number) {
      bearing += x;
      elevation = Math.min(1.56, Math.max(0.035, elevation + y));
      draw();
    },
    dispose() {
      texture.dispose();
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      renderer.dispose();
    },
  };
}
