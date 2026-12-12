import { useEffect, useRef } from "react";
import {
  AmbientLight,
  CircleGeometry,
  Color,
  DirectionalLight,
  Euler,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  Quaternion,
  Scene,
  Vector3,
  WebGLRenderer,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const DIE_SIZE = 112;
const ROLL_DURATION = 720;
const FRONT = new Vector3(0, 0, 1);
const FACE_NORMALS = [
  [0, 0, 1],
  [1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [-1, 0, 0],
  [0, 0, -1],
] as const;
const PIP_POSITIONS = [
  [[0, 0]],
  [
    [-1, 1],
    [1, -1],
  ],
  [
    [-1, 1],
    [0, 0],
    [1, -1],
  ],
  [
    [-1, 1],
    [1, 1],
    [-1, -1],
    [1, -1],
  ],
  [
    [-1, 1],
    [1, 1],
    [0, 0],
    [-1, -1],
    [1, -1],
  ],
  [
    [-1, 1],
    [1, 1],
    [-1, 0],
    [1, 0],
    [-1, -1],
    [1, -1],
  ],
] as const;

/** Roll a lit 3D die and settle on the number the server already rolled. */
export default function RollingDie({ value, turn }: { value: number; turn: number }) {
  const mount = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const host = mount.current;
    const surface = canvas.current;
    const face = FACE_NORMALS[value - 1];
    if (!host || !surface || !face || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({ canvas: surface, alpha: true, antialias: true });
    } catch {
      return; // The number is still displayed when WebGL isn't available.
    }

    const scene = new Scene();
    const camera = new PerspectiveCamera(34, 1, 0.1, 20);
    camera.position.z = 4.2;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(DIE_SIZE, DIE_SIZE, false);
    const die = new Group();
    const colors = getComputedStyle(host);
    const bodyShape = new RoundedBoxGeometry(1, 1, 1, 3, 0.1);
    const bodyPaint = new MeshStandardMaterial({
      color: new Color(colors.getPropertyValue("--color-coin-white").trim()),
    });
    const pipShape = new CircleGeometry(0.058, 16);
    const pipPaint = new MeshBasicMaterial({
      color: new Color(colors.getPropertyValue("--color-coin-ink").trim()),
    });
    die.add(new Mesh(bodyShape, bodyPaint));
    FACE_NORMALS.forEach((normal, index) => {
      const side = new Group();
      side.quaternion.setFromUnitVectors(FRONT, new Vector3(...normal));
      for (const [x, y] of PIP_POSITIONS[index] ?? []) {
        const pip = new Mesh(pipShape, pipPaint);
        pip.position.set(x * 0.24, y * 0.24, 0.502);
        side.add(pip);
      }
      die.add(side);
    });
    const light = new DirectionalLight(0xffffff, 2.2);
    light.position.set(2, 3, 4);
    scene.add(die, light, new AmbientLight(0xffffff, 1.3));
    const settled = new Quaternion().setFromUnitVectors(new Vector3(...face), FRONT);
    settled.premultiply(new Quaternion().setFromEuler(new Euler(0.22, -0.26, 0.07)));
    const roll = new Quaternion();
    const started = performance.now();
    let frame = 0;
    host.dataset.rendered = "true";

    function render(now: number) {
      const progress = Math.min((now - started) / ROLL_DURATION, 1);
      const remaining = (1 - progress) ** 2;
      roll.setFromEuler(new Euler(remaining * Math.PI * 3, remaining * Math.PI * 4, remaining * Math.PI));
      die.quaternion.copy(settled).multiply(roll);
      die.position.y = Math.sin(progress * Math.PI) * 0.34;
      renderer.render(scene, camera);
      if (progress < 1) {
        frame = requestAnimationFrame(render);
      }
    }
    frame = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(frame);
      delete host.dataset.rendered;
      bodyShape.dispose();
      bodyPaint.dispose();
      pipShape.dispose();
      pipPaint.dispose();
      renderer.dispose();
    };
  }, [value, turn]);

  return (
    <div ref={mount} className="group grid size-28 place-items-center">
      <canvas
        ref={canvas}
        width={DIE_SIZE}
        height={DIE_SIZE}
        aria-hidden="true"
        className="col-start-1 row-start-1"
      />
      <span
        aria-hidden="true"
        className="col-start-1 row-start-1 grid size-12 place-items-center rounded-lg border border-line-strong bg-page font-pixel text-2xl group-data-[rendered]:invisible"
      >
        {value}
      </span>
    </div>
  );
}
