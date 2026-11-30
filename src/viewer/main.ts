import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { CSS2DObject, CSS2DRenderer } from "three/addons/renderers/CSS2DRenderer.js";
import { formatRover, type Orientation, type Rover } from "../core/index.ts";
import type { WorldMessage } from "../server/messages.ts";

/** Fixed duration of one animated command, in milliseconds. */
const STEP_MS = 400;
const MARS = 0xb5532b;
const BODY = 0xd8d2c8;
const ARROW = 0xffd166;
const LOST_RED = 0xd32f2f;

/**
 * Scene axes: grid x is three.js +x (east) and grid y is three.js -z (north), so a camera placed
 * south of the grid shows (0, 0) at the south-west corner, bottom left.
 */
const toScene = (x: number, y: number) => new THREE.Vector3(x, 0, -y);
/** Rotation about the vertical axis for a rover model whose front points north (-z). */
const ANGLE: Record<Orientation, number> = { N: 0, W: Math.PI / 2, S: Math.PI, E: -Math.PI / 2 };

/** Frees the GPU buffers of an object removed from the scene. */
function dispose(object: THREE.Object3D) {
  object.traverse((child) => {
    if (child instanceof THREE.Mesh || child instanceof THREE.LineSegments) {
      child.geometry.dispose();
      for (const material of [child.material].flat()) material.dispose();
    }
  });
}

// --- Scene -------------------------------------------------------------------------------------

const container = document.getElementById("scene") as HTMLElement;
const gridInfo = document.getElementById("grid") as HTMLElement;
const roverList = document.getElementById("rovers") as HTMLElement;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(window.devicePixelRatio);
container.append(renderer.domElement);
const labels = new CSS2DRenderer();
labels.domElement.style.position = "absolute";
labels.domElement.style.inset = "0";
labels.domElement.style.pointerEvents = "none";
container.append(labels.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1b0f0a);
scene.add(new THREE.AmbientLight(0xffffff, 0.6));
const sun = new THREE.DirectionalLight(0xffffff, 2);
sun.position.set(-5, 10, 8);
scene.add(sun);

const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 500);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

/** Ground and grid lines of the current world; replaced on each snapshot. */
let ground = new THREE.Group();
scene.add(ground);

function buildGround(maxX: number, maxY: number) {
  scene.remove(ground);
  dispose(ground);
  ground = new THREE.Group();
  // Each position is a cell centred on its integer coordinates.
  const width = maxX + 1;
  const depth = maxY + 1;
  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(width, depth),
    new THREE.MeshStandardMaterial({ color: MARS, roughness: 1 }),
  );
  plane.rotation.x = -Math.PI / 2;
  plane.position.set(maxX / 2, 0, -maxY / 2);
  ground.add(plane);

  const points: THREE.Vector3[] = [];
  for (let x = -0.5; x <= maxX + 0.5; x++) points.push(toScene(x, -0.5), toScene(x, maxY + 0.5));
  for (let y = -0.5; y <= maxY + 0.5; y++) points.push(toScene(-0.5, y), toScene(maxX + 0.5, y));
  const lines = new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineBasicMaterial({ color: 0x3a1a0c }),
  );
  lines.position.y = 0.005;
  ground.add(lines);
  scene.add(ground);

  const size = Math.max(width, depth);
  controls.target.copy(toScene(maxX / 2, maxY / 2));
  camera.position.copy(controls.target).add(new THREE.Vector3(0, size * 0.9, size * 1.1));
  controls.update();
}

// --- Rovers ------------------------------------------------------------------------------------

type RoverView = {
  rover: Rover;
  model: THREE.Group;
  materials: THREE.MeshStandardMaterial[];
  label: HTMLElement;
};
const rovers = new Map<string, RoverView>();

/** A rover assembled from primitives, front facing north (-z), sized to fit one cell. */
function buildRoverModel(): { model: THREE.Group; materials: THREE.MeshStandardMaterial[] } {
  const body = new THREE.MeshStandardMaterial({ color: BODY, metalness: 0.3, roughness: 0.6 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.9 });
  const panel = new THREE.MeshStandardMaterial({ color: 0x1f3b73, metalness: 0.5 });
  const arrow = new THREE.MeshStandardMaterial({ color: ARROW, side: THREE.DoubleSide });
  const model = new THREE.Group();
  const add = (
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    x: number,
    y: number,
    z: number,
  ) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    model.add(mesh);
    return mesh;
  };

  add(new THREE.BoxGeometry(0.42, 0.14, 0.6), body, 0, 0.2, 0);
  const wheel = new THREE.CylinderGeometry(0.08, 0.08, 0.07, 16).rotateZ(Math.PI / 2);
  for (const z of [-0.22, 0, 0.22]) {
    for (const x of [-0.25, 0.25]) add(wheel, dark, x, 0.08, z);
  }
  add(new THREE.CylinderGeometry(0.025, 0.025, 0.3, 8), body, 0, 0.42, -0.22);
  add(new THREE.BoxGeometry(0.14, 0.08, 0.1), dark, 0, 0.6, -0.24);
  add(new THREE.BoxGeometry(0.5, 0.02, 0.24), panel, 0, 0.32, 0.26).rotation.x = -0.3;

  const shape = new THREE.Shape();
  shape.moveTo(0, 0.48);
  shape.lineTo(0.14, 0.3);
  shape.lineTo(-0.14, 0.3);
  shape.closePath();
  add(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), arrow, 0, 0.01, 0);

  return { model, materials: [body, dark, panel, arrow] };
}

function addRover(rover: Rover) {
  const { model, materials } = buildRoverModel();
  const element = document.createElement("div");
  element.className = "label";
  const label = new CSS2DObject(element);
  label.position.set(0, 0.85, 0);
  model.add(label);
  scene.add(model);
  const view: RoverView = { rover, model, materials, label: element };
  rovers.set(rover.id, view);
  place(view);
}

/** Puts a rover's model exactly where its state says, with no animation. */
function place(view: RoverView) {
  const { position, orientation, lost } = view.rover;
  view.model.position.copy(toScene(position.x, position.y));
  view.model.rotation.y = ANGLE[orientation];
  view.label.textContent = lost ? `${view.rover.id} LOST` : view.rover.id;
  view.label.classList.toggle("lost", lost);
  if (lost) for (const material of view.materials) material.color.setHex(LOST_RED);
}

function clearRovers() {
  for (const view of rovers.values()) {
    view.label.remove(); // CSS2D labels live in the DOM, outside the scene graph
    scene.remove(view.model);
    dispose(view.model);
  }
  rovers.clear();
}

function renderPanel() {
  roverList.replaceChildren(
    ...[...rovers.values()].map(({ rover }) => {
      const item = document.createElement("li");
      item.textContent = `${rover.id} ${formatRover(rover)}`;
      item.classList.toggle("lost", rover.lost);
      return item;
    }),
  );
}

// --- Messages and animation queue --------------------------------------------------------------

type Change = Exclude<WorldMessage, { type: "snapshot" }>;
/** One change being played: `frame` draws it at progress t in [0, 1], `finish` shows its end state. */
type Animation = { frame: (t: number) => void; finish: () => void };
/** Changes waiting to be animated, played one after another at a fixed duration each. */
let queue: Change[] = [];
let playing: { animation: Animation; start: number } | undefined;

function showSnapshot(message: Extract<WorldMessage, { type: "snapshot" }>) {
  queue = [];
  playing = undefined;
  clearRovers();
  const { world } = message;
  if (world === undefined) {
    scene.remove(ground);
    dispose(ground);
    gridInfo.textContent =
      "No grid yet. Run a scenario, or ask an agent to create one with create_grid.";
  } else {
    buildGround(world.grid.maxX, world.grid.maxY);
    gridInfo.textContent = `Grid: (0, 0) to (${world.grid.maxX}, ${world.grid.maxY})`;
    for (const rover of world.rovers) addRover(rover);
  }
  renderPanel();
}

function animate(message: Change): Animation {
  if (message.type === "rover-added") {
    addRover(message.rover);
    const { model } = rovers.get(message.rover.id) as RoverView;
    return {
      frame: (t) => model.scale.setScalar(Math.max(t, 0.01)),
      finish: () => model.scale.setScalar(1),
    };
  }
  const { event, rover } = message;
  const view = rovers.get(event.roverId);
  if (view === undefined) return { frame: () => {}, finish: () => {} };
  const finish = () => {
    view.rover = rover;
    place(view);
  };
  const { model } = view;
  switch (event.type) {
    case "moved": {
      const from = toScene(event.from.x, event.from.y);
      const to = toScene(event.to.x, event.to.y);
      return { frame: (t) => model.position.lerpVectors(from, to, ease(t)), finish };
    }
    case "turned": {
      const from = ANGLE[event.from];
      // Shortest way round, so L always turns left and R right.
      const delta = Math.atan2(Math.sin(ANGLE[event.to] - from), Math.cos(ANGLE[event.to] - from));
      return { frame: (t) => (model.rotation.y = from + delta * ease(t)), finish };
    }
    case "lost": // stays on its last valid position; `finish` turns it red
    case "ignored":
      return { frame: () => {}, finish };
  }
}

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

function tick(now: number) {
  if (playing === undefined) {
    const next = queue.shift();
    if (next !== undefined) playing = { animation: animate(next), start: now };
  }
  if (playing !== undefined) {
    const t = Math.min((now - playing.start) / STEP_MS, 1);
    playing.animation.frame(t);
    if (t === 1) {
      playing.animation.finish();
      playing = undefined;
      renderPanel();
    }
  }
  controls.update();
  renderer.render(scene, camera);
  labels.render(scene, camera);
  requestAnimationFrame(tick);
}

function resize() {
  const { clientWidth: width, clientHeight: height } = container;
  renderer.setSize(width, height);
  labels.setSize(width, height);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(container);
resize();
requestAnimationFrame(tick);

// --- Scenario form ----------------------------------------------------------------------------

const form = document.getElementById("scenario") as HTMLFormElement;
const problemList = document.getElementById("problems") as HTMLElement;

function showProblems(problems: readonly string[]) {
  problemList.replaceChildren(
    ...problems.map((problem) => {
      const item = document.createElement("li");
      item.textContent = problem;
      return item;
    }),
  );
}

// On success the scene plays the scenario from the stream, like every other browser.
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = form.querySelector("button") as HTMLButtonElement;
  button.disabled = true;
  try {
    const response = await fetch("/scenario", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: new FormData(form).get("text") }),
    });
    const body = (await response.json()) as {
      problems?: string[];
      error?: { message: string };
    };
    showProblems(body.problems ?? (body.error ? [body.error.message] : []));
  } catch {
    showProblems(["Could not reach the server. Is it running?"]);
  } finally {
    button.disabled = false;
  }
});

// --- Live stream -------------------------------------------------------------------------------

// The server sends a snapshot on every (re)connection, so a dropped stream recovers by itself.
const events = new EventSource("/events");
events.onmessage = (event: MessageEvent<string>) => {
  const message = JSON.parse(event.data) as WorldMessage;
  if (message.type === "snapshot") showSnapshot(message);
  else queue.push(message);
};
events.onerror = () => {
  gridInfo.textContent = "Disconnected from the server, retrying…";
};
