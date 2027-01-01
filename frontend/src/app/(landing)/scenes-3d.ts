import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshPhongMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Shape,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";

import { colorAt, lengthOf, pointAt, type Ring } from "./ring-shape";
import type { Scene3D } from "./use-scene-3d";

const EYE = 1400;

function world(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
    failIfMajorPerformanceCaveat: true,
  });
  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, EYE / 2, EYE * 2);
  camera.position.z = EYE;
  const group = new Group();
  const sky = new HemisphereLight(0xffffff, 0xe9e4fb, 2.6);
  const key = new DirectionalLight(0xffffff, 1);
  key.position.set(-300, 700, 900);
  scene.add(group, sky, key);
  return {
    group,
    key,
    sky,
    size(width: number, height: number, pixelRatio: number) {
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(width, height, false);
      camera.fov = (Math.atan(height / 2 / EYE) * 360) / Math.PI;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    },
    render: () => renderer.render(scene, camera),
    dispose() {
      group.traverse((part) => {
        if (!(part instanceof Mesh)) return;
        part.geometry.dispose();
        part.material.dispose();
      });
      renderer.dispose();
    },
  };
}

function strip(rows: number, columns: number, loops: { rows: boolean; columns: boolean }) {
  const index: number[] = [];
  for (let i = 0; i < rows - (loops.rows ? 0 : 1); i += 1) {
    for (let j = 0; j < columns - (loops.columns ? 0 : 1); j += 1) {
      const below = ((i + 1) % rows) * columns;
      const beside = (j + 1) % columns;
      const a = i * columns + j;
      const b = i * columns + beside;
      const c = below + j;
      const d = below + beside;
      index.push(a, b, c, b, d, c);
    }
  }
  return index;
}

function pastel(x: number, y: number) {
  const [r, g, b] = colorAt((Math.atan2(x, y) / (Math.PI * 2) + 1) % 1);
  return new Color().setRGB(r / 255, g / 255, b / 255, SRGBColorSpace);
}

const ALONG = 220;
const AROUND = 28;
const FLAT = 0.62;

const round = (value: number) => Math.sign(value) * Math.abs(value) ** 0.8;

function around(ring: Ring, at: number, j: number, swell: number) {
  const p = pointAt(ring, at);
  const turn = (j / AROUND) * Math.PI * 2;
  const out = round(Math.cos(turn)) * ring.thick * swell;
  const deep = ring.thick * FLAT;
  return [p.x + p.nx * out, p.y + p.ny * out, round(Math.sin(turn)) * deep * swell - deep];
}

function tube(ring: Ring) {
  const position: number[] = [];
  const color: number[] = [];
  for (let i = 0; i < ALONG; i += 1) {
    const p = pointAt(ring, i / ALONG);
    const paint = pastel(p.x, p.y);
    for (let j = 0; j < AROUND; j += 1) {
      position.push(...around(ring, i / ALONG, j, 1));
      color.push(paint.r, paint.g, paint.b);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute("color", new BufferAttribute(new Float32Array(color), 3));
  geometry.setIndex(strip(ALONG, AROUND, { rows: true, columns: true }));
  geometry.computeVertexNormals();
  return geometry;
}

function shadow(ring: Ring) {
  const position: number[] = [];
  const color: number[] = [];
  for (let i = 0; i < ALONG; i += 1) {
    const p = pointAt(ring, i / ALONG);
    [0, 0.12, 0.2, 0.12, 0].forEach((dark, j) => {
      const out = (j - 2) * ring.thick * 0.72;
      position.push(p.x + p.nx * out, p.y + p.ny * out - ring.thick * 0.35, -ring.thick * 1.6);
      color.push(0.06, 0.09, 0.16, dark);
    });
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute("color", new BufferAttribute(new Float32Array(color), 4));
  geometry.setIndex(strip(ALONG, 5, { rows: true, columns: false }).reverse());
  return geometry;
}

const COLLAR = 30;

function collar(ring: Ring) {
  const geometry = new BufferGeometry();
  const place = new BufferAttribute(new Float32Array(COLLAR * AROUND * 3), 3);
  geometry.setAttribute("position", place);
  geometry.setIndex(strip(COLLAR, AROUND, { rows: false, columns: true }));
  const half = (ring.thick * 1.14) / lengthOf(ring);
  let shown = NaN;
  return {
    geometry,
    move(at: number) {
      if (Math.abs(at - shown) < 1e-6) return;
      shown = at;
      for (let i = 0; i < COLLAR; i += 1) {
        const u = -Math.cos((i / (COLLAR - 1)) * Math.PI);
        const swell = 0.94 + 0.13 * (1 - Math.abs(u) ** 6) ** 0.4;
        for (let j = 0; j < AROUND; j += 1) {
          const [x, y, z] = around(ring, at + u * half, j, swell);
          place.setXYZ(i * AROUND + j, x, y, z);
        }
      }
      place.needsUpdate = true;
      geometry.computeVertexNormals();
      geometry.computeBoundingSphere();
    },
  };
}

export function ringScene(canvas: HTMLCanvasElement, ring: Ring, stop: () => number): Scene3D {
  const { group, key, size, render, dispose } = world(canvas);
  const under = new Mesh(
    shadow(ring),
    new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }),
  );
  under.renderOrder = -1;
  const skin = new MeshPhongMaterial({ vertexColors: true, shininess: 70, specular: 0x4a4a4a });
  const sleeve = collar(ring);
  const white = new MeshPhongMaterial({ color: 0xffffff, shininess: 60, specular: 0x333333 });
  group.add(under, new Mesh(tube(ring), skin), new Mesh(sleeve.geometry, white));

  let at = stop();
  let before = 0;
  return {
    size,
    dispose,
    draw(seconds, leanX, leanY) {
      at += (stop() - at) * (1 - Math.exp((before - seconds) / 0.24));
      before = seconds;
      sleeve.move(at);
      group.rotation.set(-leanX, leanY, 0);
      key.position.x = -300 + Math.sin(seconds * 0.4) * 500;
      render();
    },
  };
}

export function haloScene(canvas: HTMLCanvasElement): Scene3D {
  const { group, size, render, dispose } = world(canvas);
  const rings = [
    { reach: 1, thick: 0.021, spin: 0.16, roll: -0.12 },
    { reach: 0.86, thick: 0.013, spin: -0.22, roll: 0.16 },
  ].map(({ reach, thick, spin, roll }) => {
    const geometry = new TorusGeometry(reach, thick, 14, 180);
    const place = geometry.getAttribute("position");
    const color = new Float32Array(place.count * 3);
    for (let i = 0; i < place.count; i += 1) {
      pastel(place.getX(i), place.getY(i)).toArray(color, i * 3);
    }
    geometry.setAttribute("color", new BufferAttribute(color, 3));
    const skin = new MeshPhongMaterial({ vertexColors: true, shininess: 80, specular: 0x555555 });
    const bead = new Mesh(
      new SphereGeometry(thick * 1.7, 24, 16),
      new MeshPhongMaterial({ color: 0x4b3df5, shininess: 90, specular: 0x777777 }),
    );
    bead.position.x = reach;
    const hoop = new Mesh(geometry, skin);
    hoop.add(bead);
    const holder = new Group();
    holder.add(hoop);
    group.add(holder);
    return { holder, hoop, spin, roll };
  });
  let tilt = 1.1;
  return {
    dispose,
    size(width, height, pixelRatio) {
      size(width, height, pixelRatio);
      const reach = Math.min(Math.max(width * 0.45, height * 0.54), 600);
      group.scale.setScalar(reach);
      tilt = Math.acos(Math.min(0.96, (height * 0.57) / reach));
    },
    draw(seconds, leanX, leanY) {
      rings.forEach(({ holder, hoop, spin, roll }, i) => {
        holder.rotation.set(-tilt - leanX * 1.4 + Math.sin(seconds * 0.4 + i) * 0.05, leanY, roll);
        hoop.rotation.z = seconds * spin + i * 2.4;
      });
      render();
    },
  };
}

function slab(width: number, height: number, depth: number, corner: number) {
  const x = width / 2 - corner;
  const y = depth / 2 - corner;
  const shape = new Shape();
  shape.absarc(x, y, corner, 0, Math.PI / 2, false);
  shape.absarc(-x, y, corner, Math.PI / 2, Math.PI, false);
  shape.absarc(-x, -y, corner, Math.PI, Math.PI * 1.5, false);
  shape.absarc(x, -y, corner, Math.PI * 1.5, Math.PI * 2, false);
  const bevel = 4;
  const geometry = new ExtrudeGeometry(shape, {
    depth: height - bevel * 2,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 4,
    curveSegments: 10,
  });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, bevel - height / 2, 0);
  return geometry;
}

export function serverScene(canvas: HTMLCanvasElement): Scene3D {
  const { group, sky, key, size, render, dispose } = world(canvas);
  sky.intensity = 2.2;
  key.intensity = 2.4;
  const mint = new Color(0x7af0c8);
  const dim = new Color(0x2f5a55);
  const units = [-1, 0, 1].map((level) => {
    const unit = new Group();
    unit.add(
      new Mesh(
        slab(250, 44, 170, 18),
        new MeshPhongMaterial({ color: 0x4c5a86, shininess: 60, specular: 0x6a78a8 }),
      ),
    );
    for (let i = 0; i < 5; i += 1) {
      const vent = new Mesh(new BoxGeometry(6, 22, 2), new MeshBasicMaterial({ color: 0x1a2136 }));
      vent.position.set(30 + i * 14, 0, 89);
      unit.add(vent);
    }
    const lights = [0, 1, 2].map((i) => {
      const light = new Mesh(new SphereGeometry(5, 16, 12), new MeshBasicMaterial());
      light.position.set(-96 + i * 18, 0, 89);
      unit.add(light);
      return light;
    });
    group.add(unit);
    return { unit, level, lights };
  });
  return {
    dispose,
    size(width, height, pixelRatio) {
      size(width, height, pixelRatio);
      group.scale.setScalar(Math.min(width / 380, height / 310));
    },
    draw(seconds, leanX, leanY) {
      group.rotation.set(0.42 - leanX * 1.5, -0.55 + leanY * 3, 0);
      units.forEach(({ unit, level, lights }) => {
        unit.position.y = level * (55 + Math.sin(seconds * 0.9) * 5);
        lights.forEach((light, i) => {
          const on = Math.sin(seconds * (1.6 + i * 0.7) + level * 2 + i) > -0.3;
          light.material.color.copy(on ? mint : dim);
        });
      });
      render();
    },
  };
}

const SILK_DETAIL = 0.5;

const SILK = `
  uniform vec2 size;
  uniform vec2 lean;
  uniform float time;
  uniform float dark;
  uniform vec3 stops[5];

  float fold(vec2 p) {
    p += lean * 0.35;
    float sway = 0.2 * sin(p.x * 1.5 + time * 0.2) + 0.06 * sin(p.x * 3.4 - time * 0.26 + p.y * 2.0);
    float run = p.y + p.x * 0.62 + sway;
    float wide = sin(run * 7.0 + time * 0.22);
    float fine = sin(run * 15.0 - p.x * 3.0 + wide * 1.5 - time * 0.18);
    return wide * 0.5 + fine * 0.24;
  }

  vec3 blend(float at) {
    float place = fract(at) * 5.0;
    vec3 color = vec3(0.0);
    for (int i = 0; i < 5; i++) {
      float gap = abs(place - float(i));
      gap = min(gap, 5.0 - gap);
      color += stops[i] * (1.0 - smoothstep(0.0, 1.0, gap));
    }
    return color;
  }

  void main() {
    vec2 at = gl_FragCoord.xy / size;
    vec2 p = gl_FragCoord.xy / size.y;
    float h = fold(p);
    vec2 slope = vec2(fold(p + vec2(0.004, 0.0)) - h, fold(p + vec2(0.0, 0.004)) - h) / 0.004;
    vec3 normal = normalize(vec3(-slope * 0.15, 1.0));
    float lit = dot(normal, normalize(vec3(-0.3, 0.7, 0.65)));
    float shade = 1.0 - clamp(lit, 0.0, 1.0);
    float gleam = pow(max(lit, 0.0), 10.0);
    vec3 tint = blend(p.x * 0.3 - p.y * 0.26 + h * 0.05 + time * 0.008);
    vec3 day = mix(vec3(1.0), tint - 0.1 * shade * shade, 0.34 + 0.62 * shade - 0.24 * gleam);
    float aside = abs(p.x - 0.5 * size.x / size.y);
    float words = (1.0 - smoothstep(0.3, 0.62, aside)) * smoothstep(0.5, 0.64, at.y);
    day = mix(day, vec3(1.0), words * 0.62);
    vec3 night = pow(tint, vec3(2.6)) * (0.08 + 0.3 * gleam + 0.14 * lit);
    float fade = (1.0 - smoothstep(0.6, 1.0, at.y)) * smoothstep(0.0, 0.2, at.y);
    gl_FragColor = vec4(mix(day, night, dark) * fade, fade);
  }
`;

export function silkScene(canvas: HTMLCanvasElement): Scene3D {
  const renderer = new WebGLRenderer({
    canvas,
    alpha: true,
    powerPreference: "low-power",
    failIfMajorPerformanceCaveat: true,
  });
  const values = {
    size: { value: new Vector2() },
    lean: { value: new Vector2() },
    time: { value: 0 },
    dark: { value: 0 },
    stops: {
      value: [0xa5c8fb, 0xc7baf8, 0xefb4e0, 0xfbd0bd, 0xb2e6d3].map((hex) =>
        new Vector3(hex >> 16, (hex >> 8) & 255, hex & 255).divideScalar(255),
      ),
    },
  };
  const skin = new ShaderMaterial({
    uniforms: values,
    vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: SILK,
    depthTest: false,
  });
  const sheet = new Mesh(new PlaneGeometry(2, 2), skin);
  sheet.frustumCulled = false;
  const scene = new Scene().add(sheet);
  const camera = new PerspectiveCamera();
  return {
    size(width, height, pixelRatio) {
      renderer.setPixelRatio(pixelRatio * SILK_DETAIL);
      renderer.setSize(width, height, false);
      renderer.getDrawingBufferSize(values.size.value);
    },
    draw(seconds, leanX, leanY) {
      values.time.value = seconds * 1.6;
      values.lean.value.set(leanY, leanX);
      values.dark.value = document.documentElement.classList.contains("dark") ? 1 : 0;
      renderer.render(scene, camera);
    },
    dispose() {
      sheet.geometry.dispose();
      skin.dispose();
      renderer.dispose();
    },
  };
}
