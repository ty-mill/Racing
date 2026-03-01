import * as THREE from "https://unpkg.com/three@0.160.0/build/three.module.js";

const canvas = document.querySelector("#game");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xaed8ff);
scene.fog = new THREE.Fog(0xaed8ff, 200, 520);

const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 320);

const hemi = new THREE.HemisphereLight(0xd8e7ff, 0x1a231c, 0.7);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xffe3b8, 1.3);
sun.position.set(55, 70, -15);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.near = 5;
sun.shadow.camera.far = 180;
sun.shadow.camera.left = -90;
sun.shadow.camera.right = 90;
sun.shadow.camera.top = 90;
sun.shadow.camera.bottom = -90;
sun.shadow.bias = -0.00025;
sun.shadow.normalBias = 0.02;
scene.add(sun);

const ambient = new THREE.AmbientLight(0x41504a, 0.55);
scene.add(ambient);

const skyCanvas = document.createElement("canvas");
skyCanvas.width = 2;
skyCanvas.height = 2;
const skyCtx = skyCanvas.getContext("2d");
const skyGradient = skyCtx.createLinearGradient(0, 0, 0, skyCanvas.height);
skyGradient.addColorStop(0, "#6fb5ff");
skyGradient.addColorStop(0.6, "#cde7ff");
skyGradient.addColorStop(1, "#f7fbff");
skyCtx.fillStyle = skyGradient;
skyCtx.fillRect(0, 0, skyCanvas.width, skyCanvas.height);
const skyTexture = new THREE.CanvasTexture(skyCanvas);
skyTexture.magFilter = THREE.LinearFilter;
skyTexture.minFilter = THREE.LinearFilter;
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(360, 32, 32),
  new THREE.MeshBasicMaterial({ map: skyTexture, side: THREE.BackSide })
);
scene.add(sky);

function makeNoiseTexture({
  size = 512,
  base = "#555",
  noise = 24,
  alpha = 0.25,
  stripe = null
} = {}) {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < noise * 800; i += 1) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const s = 1 + Math.random() * 2.2;
    ctx.fillStyle = `rgba(255,255,255,${alpha * Math.random()})`;
    ctx.fillRect(x, y, s, s);
  }
  if (stripe) {
    ctx.strokeStyle = stripe.color;
    ctx.lineWidth = stripe.width;
    ctx.globalAlpha = stripe.alpha;
    for (let y = 0; y < size; y += stripe.spacing) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y + stripe.slant);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const grassTex = makeNoiseTexture({
  size: 512,
  base: "#2a5a2a",
  noise: 28,
  alpha: 0.22,
  stripe: { color: "#1e441f", width: 1.1, spacing: 14, slant: 4, alpha: 0.22 }
});
grassTex.repeat.set(7, 7);

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(220, 64),
  new THREE.MeshStandardMaterial({
    color: 0x3a7133,
    map: grassTex,
    roughness: 0.96,
    metalness: 0.0
  })
);
ground.receiveShadow = true;
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

const trackWidth = 16;
const trackPoints = [
  new THREE.Vector3(70, 0, 55),
  new THREE.Vector3(30, 0, 78),
  new THREE.Vector3(-30, 0, 66),
  new THREE.Vector3(-68, 0, 28),
  new THREE.Vector3(-55, 0, -8),
  new THREE.Vector3(-10, 0, -6),
  new THREE.Vector3(26, 0, -28),
  new THREE.Vector3(64, 0, -42),
  new THREE.Vector3(75, 0, -6),
  new THREE.Vector3(46, 0, 22),
  new THREE.Vector3(2, 0, 38),
  new THREE.Vector3(38, 0, 56)
];

const trackCurve = new THREE.CatmullRomCurve3(trackPoints, true, "centripetal");
const trackLength = trackCurve.getLength();
const trackSegments = 1200;

function getTrackFrame(t) {
  const pos = trackCurve.getPointAt(t);
  const tangent = trackCurve.getTangentAt(t).normalize();
  const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
  return { pos, tangent, normal };
}

function buildRibbonGeometry(offset = 0, width = trackWidth) {
  const positions = [];
  const normals = [];
  const indices = [];

  for (let i = 0; i <= trackSegments; i += 1) {
    const t = i / trackSegments;
    const { pos, normal } = getTrackFrame(t);
    const left = pos.clone().add(normal.clone().multiplyScalar(width / 2 + offset));
    const right = pos.clone().add(normal.clone().multiplyScalar(-width / 2 + offset));

    positions.push(left.x, left.y, left.z, right.x, right.y, right.z);
    normals.push(0, 1, 0, 0, 1, 0);

    if (i < trackSegments) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

const shoulder = new THREE.Mesh(
  buildRibbonGeometry(0, trackWidth + 6),
  new THREE.MeshBasicMaterial({ color: 0x9a6b3a, side: THREE.DoubleSide })
);
shoulder.position.y = 0.04;
scene.add(shoulder);

const track = new THREE.Mesh(
  buildRibbonGeometry(0, trackWidth),
  new THREE.MeshBasicMaterial({ color: 0x5a5f69, side: THREE.DoubleSide })
);
track.position.y = 0.08;
scene.add(track);

// Edge lines removed per user request.

const centerLine = new THREE.Mesh(
  buildRibbonGeometry(0, 0.6),
  new THREE.MeshBasicMaterial({ color: 0xf1d48b, side: THREE.DoubleSide })
);
centerLine.position.y = 0.09;
scene.add(centerLine);

const startT = 0.12;
const startFrame = getTrackFrame(startT);
const checkerCanvas = document.createElement("canvas");
checkerCanvas.width = 512;
checkerCanvas.height = 96;
const checkerCtx = checkerCanvas.getContext("2d");
checkerCtx.fillStyle = "#111";
checkerCtx.fillRect(0, 0, checkerCanvas.width, checkerCanvas.height);
const checkerCols = 20;
const checkerRows = 4;
const cellW = checkerCanvas.width / checkerCols;
const cellH = checkerCanvas.height / checkerRows;
for (let y = 0; y < checkerRows; y += 1) {
  for (let x = 0; x < checkerCols; x += 1) {
    if ((x + y) % 2 === 0) {
      checkerCtx.fillStyle = "#f2f2f2";
      checkerCtx.fillRect(x * cellW, y * cellH, cellW, cellH);
    }
  }
}
const checkerTex = new THREE.CanvasTexture(checkerCanvas);
checkerTex.magFilter = THREE.NearestFilter;
checkerTex.minFilter = THREE.LinearFilter;
const startLineMat = new THREE.MeshBasicMaterial({ map: checkerTex, side: THREE.DoubleSide });
startLineMat.polygonOffset = true;
startLineMat.polygonOffsetFactor = -4;
startLineMat.polygonOffsetUnits = -4;
const startLine = new THREE.Mesh(new THREE.PlaneGeometry(trackWidth, 3.2), startLineMat);
startLine.position.copy(startFrame.pos).add(new THREE.Vector3(0, 0.102, 0));
const up = new THREE.Vector3(0, 1, 0);
const startBasis = new THREE.Matrix4().makeBasis(
  startFrame.normal.clone().normalize(),
  startFrame.tangent.clone().normalize(),
  up
);
startLine.quaternion.setFromRotationMatrix(startBasis);
startLine.renderOrder = 20;
scene.add(startLine);
const startTangent = startFrame.tangent.clone().normalize();
const startNormal = startFrame.normal.clone().normalize();

// Barriers removed to keep the track readable.

const frames = Array.from({ length: trackSegments + 1 }, (_, i) => getTrackFrame(i / trackSegments));

const foliageGroup = new THREE.Group();
scene.add(foliageGroup);
const treeTrunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3b2b, roughness: 0.9 });
const treeLeafMat = new THREE.MeshStandardMaterial({ color: 0x3f7a3c, roughness: 0.8 });

function addTree(pos, scale = 1) {
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.4 * scale, 0.5 * scale, 3 * scale, 6), treeTrunkMat);
  trunk.position.copy(pos).add(new THREE.Vector3(0, 1.5 * scale, 0));
  trunk.castShadow = true;
  foliageGroup.add(trunk);

  const crown = new THREE.Mesh(new THREE.SphereGeometry(1.8 * scale, 10, 10), treeLeafMat);
  crown.position.copy(pos).add(new THREE.Vector3(0, 3.5 * scale, 0));
  crown.castShadow = true;
  foliageGroup.add(crown);

  const crown2 = new THREE.Mesh(new THREE.SphereGeometry(1.2 * scale, 10, 10), treeLeafMat.clone());
  crown2.material.color.offsetHSL((Math.random() - 0.5) * 0.04, 0, (Math.random() - 0.5) * 0.06);
  crown2.position.copy(pos).add(new THREE.Vector3(0.9 * scale, 4.2 * scale, -0.6 * scale));
  crown2.castShadow = true;
  foliageGroup.add(crown2);
}

for (let i = 0; i < 40; i += 1) {
  const t = Math.random();
  const { pos, normal } = getTrackFrame(t);
  const side = Math.random() > 0.5 ? 1 : -1;
  const distance = trackWidth / 2 + 20 + Math.random() * 26;
  const treePos = pos.clone().add(normal.clone().multiplyScalar(distance * side));
  const nearest = nearestTrackT(treePos);
  const frame = getTrackFrame(nearest);
  const offset = (treePos.x - frame.pos.x) * frame.normal.x + (treePos.z - frame.pos.z) * frame.normal.z;
  if (Math.abs(offset) > trackWidth / 2 + 10) {
    addTree(treePos, 0.7 + Math.random() * 0.8);
  }
}

// Flowers removed to reduce clutter.

const kart = new THREE.Group();
scene.add(kart);

const body = new THREE.Mesh(
  new THREE.BoxGeometry(2.4, 0.8, 4),
  new THREE.MeshStandardMaterial({ color: 0xff5f5f, roughness: 0.3, metalness: 0.25 })
);
body.castShadow = true;
body.position.y = 0.6;
kart.add(body);

const seat = new THREE.Mesh(
  new THREE.BoxGeometry(1.2, 0.6, 1.4),
  new THREE.MeshStandardMaterial({ color: 0x1b1f2a, roughness: 0.8 })
);
seat.castShadow = true;
seat.position.set(0, 1.05, -0.2);
kart.add(seat);

const wheelGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.4, 18);
const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0e1116, roughness: 0.9 });

const wheelPositions = [
  [-1.15, 0.35, 1.35],
  [1.15, 0.35, 1.35],
  [-1.15, 0.35, -1.35],
  [1.15, 0.35, -1.35]
];

const wheels = wheelPositions.map((pos) => {
  const wheel = new THREE.Mesh(wheelGeo, wheelMat);
  wheel.rotation.z = Math.PI / 2;
  wheel.castShadow = true;
  wheel.position.set(pos[0], pos[1], pos[2]);
  kart.add(wheel);
  return wheel;
});

const spoiler = new THREE.Mesh(
  new THREE.BoxGeometry(2.2, 0.2, 0.4),
  new THREE.MeshStandardMaterial({ color: 0x1b1f2a, roughness: 0.6 })
);
spoiler.position.set(0, 1.0, -1.8);
spoiler.castShadow = true;
kart.add(spoiler);

const startPos = startFrame.pos.clone();
kart.position.copy(startPos);

let heading = Math.atan2(startFrame.tangent.x, startFrame.tangent.z);
let velAngle = heading;
let speed = 0;
let driftEnergy = 0;
let boostTimer = 0;
let lastDrift = false;
let lastTrackT = startT;

const raceState = {
  status: "countdown",
  countdown: 3,
  countdownTimer: 0,
  totalLaps: 3,
  finished: false,
  finishTimes: new Map(),
  goTimer: 0,
  winner: null,
  startTime: 0,
  lapStartTime: 0,
  lastLapTime: 0,
  lapFlashTimer: 0,
  lapCountCooldown: 0
};
let laps = 0;

const input = {
  throttle: 0,
  steer: 0,
  drift: false,
  useItem: false
};

const keys = new Set();
window.addEventListener("keydown", (e) => {
  keys.add(e.code);
  if (e.code === "Space") input.useItem = true;
  if (e.code === "KeyR") resetKart();
});
window.addEventListener("keyup", (e) => keys.delete(e.code));

function resetKart() {
  kart.position.copy(startPos);
  heading = Math.atan2(startFrame.tangent.x, startFrame.tangent.z);
  velAngle = heading;
  speed = 0;
  driftEnergy = 0;
  boostTimer = 0;
  laps = 0;
  lastTrackT = startT;
  raceState.status = "countdown";
  raceState.countdown = 3;
  raceState.countdownTimer = 0;
  raceState.finishTimes.clear();
  raceState.finished = false;
  raceState.goTimer = 0;
  raceState.winner = null;
  raceState.startTime = 0;
  raceState.lapStartTime = 0;
  raceState.lastLapTime = 0;
  raceState.lapFlashTimer = 0;
  raceState.lapCountCooldown = 0;
  shells.forEach((shell) => scene.remove(shell.mesh));
  shells.length = 0;
  itemState.current = null;
  resultEl.textContent = "";
  lapFlashEl.textContent = "";
}

function updateInput() {
  input.throttle =
    (keys.has("KeyW") ? 1 : 0) +
    (keys.has("KeyS") ? -1 : 0) +
    (keys.has("ArrowUp") ? 1 : 0) +
    (keys.has("ArrowDown") ? -1 : 0);
  input.steer =
    (keys.has("KeyA") ? 1 : 0) +
    (keys.has("KeyD") ? -1 : 0) +
    (keys.has("ArrowLeft") ? 1 : 0) +
    (keys.has("ArrowRight") ? -1 : 0);
  input.drift = keys.has("ShiftLeft") || keys.has("ShiftRight");
}

function useItem() {
  if (!itemState.current || raceState.status !== "running") return;
  if (itemState.current === "boost") {
    boostTimer = Math.min(3.0, boostTimer + 1.4);
    speed = Math.min(34, speed + 10);
  } else if (itemState.current === "shell") {
    const direction = new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading)).normalize();
    spawnShell(kart.position.clone(), direction, chooseShellTarget());
  }
  itemState.current = null;
}

function angleLerp(a, b, t) {
  const diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  return a + diff * t;
}

const mapBounds = frames.reduce(
  (acc, frame) => {
    acc.minX = Math.min(acc.minX, frame.pos.x);
    acc.maxX = Math.max(acc.maxX, frame.pos.x);
    acc.minZ = Math.min(acc.minZ, frame.pos.z);
    acc.maxZ = Math.max(acc.maxZ, frame.pos.z);
    return acc;
  },
  { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity }
);

function resizeMinimap() {
  const size = minimap.clientWidth || 180;
  const ratio = window.devicePixelRatio || 1;
  minimap.width = size * ratio;
  minimap.height = size * ratio;
  mapCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function mapProject(pos, size) {
  const padding = 10;
  const rangeX = mapBounds.maxX - mapBounds.minX;
  const rangeZ = mapBounds.maxZ - mapBounds.minZ;
  const scale = (size - padding * 2) / Math.max(rangeX, rangeZ);
  const x = (pos.x - mapBounds.minX) * scale + padding;
  const y = (pos.z - mapBounds.minZ) * scale + padding;
  return { x, y };
}

function drawMinimap() {
  const size = minimap.clientWidth || 180;
  const ratio = minimap.width / size;
  mapCtx.setTransform(1, 0, 0, 1, 0, 0);
  mapCtx.clearRect(0, 0, minimap.width, minimap.height);
  mapCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
  mapCtx.fillStyle = "rgba(20, 16, 12, 0.9)";
  mapCtx.fillRect(0, 0, size, size);
  mapCtx.lineCap = "round";
  mapCtx.lineJoin = "round";

  mapCtx.strokeStyle = "#2b2320";
  mapCtx.lineWidth = 10;
  mapCtx.beginPath();
  frames.forEach((frame, i) => {
    const p = mapProject(frame.pos, size);
    if (i === 0) mapCtx.moveTo(p.x, p.y);
    else mapCtx.lineTo(p.x, p.y);
  });
  mapCtx.closePath();
  mapCtx.stroke();

  mapCtx.strokeStyle = "#f2d7b3";
  mapCtx.lineWidth = 4;
  mapCtx.beginPath();
  frames.forEach((frame, i) => {
    const p = mapProject(frame.pos, size);
    if (i === 0) mapCtx.moveTo(p.x, p.y);
    else mapCtx.lineTo(p.x, p.y);
  });
  mapCtx.closePath();
  mapCtx.stroke();

  const startPoint = mapProject(startFrame.pos, size);
  mapCtx.strokeStyle = "#ff6b6b";
  mapCtx.lineWidth = 3;
  mapCtx.beginPath();
  mapCtx.arc(startPoint.x, startPoint.y, 6, 0, Math.PI * 2);
  mapCtx.stroke();

  const playerDot = mapProject(kart.position, size);
  mapCtx.fillStyle = "#ff5f5f";
  mapCtx.beginPath();
  mapCtx.arc(playerDot.x, playerDot.y, 4, 0, Math.PI * 2);
  mapCtx.fill();

  aiCars.forEach((ai) => {
    const dot = mapProject(ai.group.position, size);
    mapCtx.fillStyle = "#7ee0a1";
    mapCtx.beginPath();
    mapCtx.arc(dot.x, dot.y, 3, 0, Math.PI * 2);
    mapCtx.fill();
  });
}

function clampToTrack(pos) {
  let bestIndex = 0;
  let bestDist = Infinity;
  for (let i = 0; i < frames.length; i += 1) {
    const dx = pos.x - frames[i].pos.x;
    const dz = pos.z - frames[i].pos.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestDist) {
      bestDist = d2;
      bestIndex = i;
    }
  }

  const frame = frames[bestIndex];
  const offset = (pos.x - frame.pos.x) * frame.normal.x + (pos.z - frame.pos.z) * frame.normal.z;
  if (Math.abs(offset) > trackWidth / 2) {
    const clamped = THREE.MathUtils.clamp(offset, -trackWidth / 2, trackWidth / 2);
    pos.x = frame.pos.x + frame.normal.x * clamped;
    pos.z = frame.pos.z + frame.normal.z * clamped;
    return true;
  }
  return false;
}

function nearestTrackT(pos) {
  let bestIndex = 0;
  let bestDist = Infinity;
  for (let i = 0; i < frames.length; i += 1) {
    const dx = pos.x - frames[i].pos.x;
    const dz = pos.z - frames[i].pos.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestDist) {
      bestDist = d2;
      bestIndex = i;
    }
  }
  return bestIndex / trackSegments;
}

function nearestTrackTLocal(pos, hintT, searchFraction = 0.08) {
  const hintIndex = Math.round(hintT * trackSegments);
  const radius = Math.max(10, Math.round(trackSegments * searchFraction));
  let bestIndex = hintIndex;
  let bestDist = Infinity;
  for (let d = -radius; d <= radius; d += 1) {
    let idx = hintIndex + d;
    while (idx < 0) idx += trackSegments;
    while (idx > trackSegments) idx -= trackSegments;
    const frame = frames[idx];
    const dx = pos.x - frame.pos.x;
    const dz = pos.z - frame.pos.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestDist) {
      bestDist = d2;
      bestIndex = idx;
    }
  }
  return bestIndex / trackSegments;
}

function crossedStartForward(prevT, currT, markerT) {
  if (currT >= prevT) {
    return prevT < markerT && currT >= markerT;
  }
  return prevT < markerT || currT >= markerT;
}

function isNearStartLine(pos) {
  const delta = pos.clone().sub(startFrame.pos);
  const lateral = delta.dot(startNormal);
  const longitudinal = delta.dot(startTangent);
  return Math.abs(lateral) <= trackWidth * 0.75 && Math.abs(longitudinal) <= 10;
}

function resolveKartAICollisions() {
  const minDistance = 2.35;
  const kartForward = new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading));

  aiCars.forEach((ai) => {
    const delta = kart.position.clone().sub(ai.group.position);
    delta.y = 0;
    const dist = delta.length();
    if (dist <= 0.0001 || dist >= minDistance) return;

    const normal = delta.normalize();
    const penetration = minDistance - dist;

    // Separate bodies so they do not overlap.
    kart.position.addScaledVector(normal, penetration * 0.62);
    ai.group.position.addScaledVector(normal, -penetration * 0.38);

    // Transfer some momentum and add a small steering kick.
    const relative = Math.max(0, speed - ai.speed * 0.6);
    speed = Math.max(-14, speed - (2.4 + relative * 0.28));
    ai.hitTimer = Math.max(ai.hitTimer, 0.35);

    const steerKick = Math.sign(kartForward.x * normal.z - kartForward.z * normal.x);
    heading += steerKick * 0.06;
    velAngle += steerKick * 0.03;
  });
}

const boostPadGeo = new THREE.BoxGeometry(6, 0.18, 2.6);
const boostPadMat = new THREE.MeshStandardMaterial({
  color: 0x3a9bff,
  emissive: 0x1f6fff,
  emissiveIntensity: 1.2,
  roughness: 0.15,
  metalness: 0.4
});
const boostGlowGeo = new THREE.PlaneGeometry(7, 3.4);
const boostGlowMat = new THREE.MeshBasicMaterial({
  color: 0x6ec6ff,
  transparent: true,
  opacity: 0.5
});

const boostPads = [0.1, 0.28, 0.46, 0.67, 0.86].map((t) => {
  const frame = getTrackFrame(t);
  const pad = new THREE.Mesh(boostPadGeo, boostPadMat.clone());
  pad.position.copy(frame.pos).add(new THREE.Vector3(0, 0.07, 0));
  pad.rotation.y = Math.atan2(frame.tangent.x, frame.tangent.z);
  pad.receiveShadow = true;
  scene.add(pad);

  const glow = new THREE.Mesh(boostGlowGeo, boostGlowMat.clone());
  glow.position.copy(frame.pos).add(new THREE.Vector3(0, 0.09, 0));
  glow.rotation.x = -Math.PI / 2;
  glow.rotation.z = Math.atan2(frame.tangent.x, frame.tangent.z);
  scene.add(glow);

  return { mesh: pad, glow, t };
});

const pickupGeo = new THREE.SphereGeometry(0.7, 18, 18);
const pickupMat = new THREE.MeshStandardMaterial({
  color: 0xffbe5c,
  emissive: 0xff9c33,
  emissiveIntensity: 0.7,
  roughness: 0.3
});

const pickups = [0.18, 0.36, 0.58, 0.74, 0.93].map((t, i) => {
  const frame = getTrackFrame(t);
  const offset = i % 2 === 0 ? 3.2 : -3.2;
  const orb = new THREE.Mesh(pickupGeo, pickupMat);
  orb.position.copy(frame.pos).add(frame.normal.clone().multiplyScalar(offset)).add(new THREE.Vector3(0, 1.3, 0));
  orb.castShadow = true;
  scene.add(orb);
  return { mesh: orb, t, active: true, cooldown: 0 };
});

const itemState = { current: null };
const shells = [];

function randomItem() {
  return Math.random() < 0.5 ? "boost" : "shell";
}

function chooseShellTarget() {
  let best = null;
  let bestDelta = Infinity;
  aiCars.forEach((ai) => {
    const isAhead = ai.laps > laps || (ai.laps === laps && ai.t > lastTrackT);
    if (!isAhead) return;
    const delta = (ai.laps - laps) + (ai.t - lastTrackT);
    if (delta < bestDelta) {
      bestDelta = delta;
      best = ai;
    }
  });
  return best;
}

function spawnShell(position, direction, target) {
  const shell = new THREE.Mesh(
    new THREE.SphereGeometry(0.4, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0x6ad0ff, roughness: 0.3, metalness: 0.2 })
  );
  shell.position.copy(position).add(direction.clone().multiplyScalar(2)).add(new THREE.Vector3(0, 0.4, 0));
  shell.castShadow = true;
  scene.add(shell);
  shells.push({ mesh: shell, velocity: direction.clone().multiplyScalar(22), life: 2.6, active: true, target });
}

class AICar {
  constructor(color, offset, baseSpeed, name) {
    this.group = new THREE.Group();
    this.offset = offset;
    this.speed = baseSpeed;
    this.baseSpeed = baseSpeed;
    this.boostTimer = 0;
    this.t = Math.random();
    this.lastT = this.t;
    this.laps = 0;
    this.name = name;
    this.hitTimer = 0;
    this.lapCooldown = 0;

    const aiBody = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 0.7, 3.8),
      new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.2 })
    );
    aiBody.castShadow = true;
    aiBody.position.y = 0.55;
    this.group.add(aiBody);

    const aiSeat = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.5, 1.2),
      new THREE.MeshStandardMaterial({ color: 0x1b1f2a, roughness: 0.8 })
    );
    aiSeat.position.set(0, 0.95, -0.1);
    aiSeat.castShadow = true;
    this.group.add(aiSeat);

    const aiSpoiler = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 0.18, 0.35),
      new THREE.MeshStandardMaterial({ color: 0x1b1f2a, roughness: 0.6 })
    );
    aiSpoiler.position.set(0, 0.95, -1.7);
    aiSpoiler.castShadow = true;
    this.group.add(aiSpoiler);

    wheelPositions.forEach((pos) => {
      const wheel = new THREE.Mesh(wheelGeo, wheelMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.castShadow = true;
      wheel.position.set(pos[0], pos[1], pos[2]);
      this.group.add(wheel);
    });

    scene.add(this.group);
  }

  update(dt) {
    if (raceState.status !== "running") return;

    this.boostTimer = Math.max(0, this.boostTimer - dt);
    this.hitTimer = Math.max(0, this.hitTimer - dt);
    this.lapCooldown = Math.max(0, this.lapCooldown - dt);
    const hitPenalty = this.hitTimer > 0 ? 0.6 : 1;
    const targetSpeed = this.baseSpeed * (this.boostTimer > 0 ? 1.25 : 1) * hitPenalty;
    this.speed = THREE.MathUtils.lerp(this.speed, targetSpeed, 0.15);
    this.t = (this.t + (this.speed * dt) / trackLength) % 1;

    if (this.lapCooldown <= 0 && crossedStartForward(this.lastT, this.t, startT) && isNearStartLine(this.group.position)) {
      this.laps += 1;
      this.lapCooldown = 2.5;
    }
    this.lastT = this.t;

    const frame = getTrackFrame(this.t);
    const pos = frame.pos.clone().add(frame.normal.clone().multiplyScalar(this.offset));
    this.group.position.copy(pos);
    this.group.rotation.y = Math.atan2(frame.tangent.x, frame.tangent.z);
  }
}

const aiCars = [
  new AICar(0x79d2ff, -3.5, 18, "Azure"),
  new AICar(0xffbe5c, 2.8, 17.5, "Solar"),
  new AICar(0x8ef79f, -1.8, 18.5, "Mint")
];

const statsEl = document.querySelector("#stats");
const countdownEl = document.querySelector("#countdown");
const resultEl = document.querySelector("#result");
const lapFlashEl = document.querySelector("#lap-flash");
const raceInfoEl = document.querySelector("#race-info");
const timerEl = document.querySelector("#timer");
const itemEl = document.querySelector("#item");
const standingsEl = document.querySelector("#standings");
const speedoNeedleEl = document.querySelector("#speedo-needle");
const speedoValueEl = document.querySelector("#speedo-value");
const minimap = document.querySelector("#minimap");
const mapCtx = minimap.getContext("2d");

function updateCountdown(dt) {
  if (raceState.status !== "countdown") return;
  raceState.countdownTimer += dt;
  const remaining = Math.max(0, 3 - raceState.countdownTimer);
  const display = remaining > 0 ? Math.ceil(remaining) : 0;
  if (remaining <= 0) {
    raceState.status = "running";
    countdownEl.textContent = "GO!";
    raceState.goTimer = 0;
    raceState.startTime = performance.now();
    raceState.lapStartTime = raceState.startTime;
  } else {
    countdownEl.textContent = String(display);
  }
}

function formatTime(ms) {
  const total = Math.max(0, ms) / 1000;
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${seconds.toFixed(1).padStart(4, "0")}`;
}

function updateResult(now) {
  if (raceState.status !== "running") return;

  const racerEntries = [
    { name: "You", laps, t: lastTrackT, finished: raceState.finishTimes.has("You") }
  ];

  aiCars.forEach((ai) => {
    racerEntries.push({ name: ai.name, laps: ai.laps, t: ai.t, finished: raceState.finishTimes.has(ai.name) });
  });

  racerEntries.sort((a, b) => {
    if (a.laps !== b.laps) return b.laps - a.laps;
    return b.t - a.t;
  });

  const position = racerEntries.findIndex((r) => r.name === "You") + 1;
  const leader = racerEntries[0];

  if (laps >= raceState.totalLaps && !raceState.finishTimes.has("You")) {
    raceState.finishTimes.set("You", now);
  }

  aiCars.forEach((ai) => {
    if (ai.laps >= raceState.totalLaps && !raceState.finishTimes.has(ai.name)) {
      raceState.finishTimes.set(ai.name, now);
    }
  });

  if (!raceState.winner && raceState.finishTimes.size > 0) {
    const results = Array.from(raceState.finishTimes.entries()).sort((a, b) => a[1] - b[1]);
    raceState.winner = results[0][0];
  }

  if (!raceState.finished && raceState.finishTimes.has("You")) {
    raceState.finished = true;
    const winner = raceState.winner || "You";
    resultEl.textContent = `${winner.toUpperCase()} WINS!`;
    raceState.status = "finished";
  }

  return { position, leader, racers: racerEntries };
}

let lastTime = performance.now();
function tick(now) {
  const dt = Math.min((now - lastTime) / 1000, 0.033);
  lastTime = now;

  updateInput();
  updateCountdown(dt);
  raceState.lapCountCooldown = Math.max(0, raceState.lapCountCooldown - dt);

  if (input.useItem) {
    useItem();
    input.useItem = false;
  }

  if (raceState.status !== "running") {
    input.throttle = 0;
    input.steer = 0;
    input.drift = false;
  }

  boostTimer = Math.max(0, boostTimer - dt);
  const boostFactor = boostTimer > 0 ? 1.35 : 1;
  const maxSpeed = 26 * boostFactor;
  const throttle = THREE.MathUtils.clamp(input.throttle, -1, 1);
  const forwardAccel = 28 * (boostTimer > 0 ? 1.15 : 1);
  const reverseAccel = 16;
  const brakePower = 36;
  const coastDrag = throttle === 0 ? 8 : 2.8;

  if (throttle > 0) {
    if (speed < 0) {
      speed = Math.min(0, speed + brakePower * dt);
    } else {
      speed += throttle * forwardAccel * dt;
    }
  } else if (throttle < 0) {
    if (speed > 0) {
      speed = Math.max(0, speed - brakePower * dt);
    } else {
      speed += throttle * reverseAccel * dt;
    }
  }

  if (speed > maxSpeed) speed = maxSpeed;
  if (speed < -14) speed = -14;

  if (speed > 0) speed = Math.max(0, speed - coastDrag * dt);
  if (speed < 0) speed = Math.min(0, speed + coastDrag * dt);

  const steerRate = 1.7;
  const driftBoost = input.drift && Math.abs(speed) > 6;
  const turnPower = steerRate * (0.4 + Math.min(Math.abs(speed) / maxSpeed, 1));
  const driftTurn = driftBoost ? 1.8 : 1;
  const steerDir = speed >= 0 ? 1 : -1;
  heading += input.steer * turnPower * driftTurn * steerDir * dt;

  const traction = driftBoost ? 0.04 : 0.14;
  velAngle = angleLerp(velAngle, heading, traction);

  const forward = new THREE.Vector3(Math.sin(velAngle), 0, Math.cos(velAngle));
  kart.position.addScaledVector(forward, speed * dt);

  if (clampToTrack(kart.position)) {
    speed *= 0.6;
    driftEnergy = Math.max(0, driftEnergy - 0.4);
  }

  kart.rotation.y = heading;
  wheels.forEach((wheel) => {
    wheel.rotation.x -= speed * dt * 1.2;
  });

  if (driftBoost) {
    driftEnergy = Math.min(1, driftEnergy + 0.6 * dt);
  } else {
    driftEnergy = Math.max(0, driftEnergy - 0.7 * dt);
  }

  if (lastDrift && !driftBoost && driftEnergy > 0.7) {
    boostTimer = Math.min(2.2, boostTimer + 0.8);
  }
  lastDrift = driftBoost;

  boostPads.forEach((pad, index) => {
    const pulse = 0.6 + Math.sin(now / 220 + index) * 0.4;
    pad.mesh.material.emissiveIntensity = 0.9 + pulse * 0.9;
    pad.glow.material.opacity = 0.25 + pulse * 0.35;
    pad.glow.scale.set(1 + pulse * 0.05, 1 + pulse * 0.12, 1);

    const distance = pad.mesh.position.distanceTo(kart.position);
    if (distance < 3.3) {
      boostTimer = Math.min(2.5, boostTimer + 0.9);
    }
  });

  pickups.forEach((pickup) => {
    if (!pickup.active) {
      pickup.cooldown -= dt;
      if (pickup.cooldown <= 0) {
        pickup.active = true;
        pickup.mesh.visible = true;
      }
      return;
    }

    pickup.mesh.rotation.y += dt;
    const bob = Math.sin(now / 300 + pickup.t) * 0.2;
    pickup.mesh.position.y = 1.2 + bob;

    if (pickup.mesh.position.distanceTo(kart.position) < 2.2) {
      pickup.active = false;
      pickup.cooldown = 4.5;
      pickup.mesh.visible = false;
      if (!itemState.current) {
        itemState.current = randomItem();
      } else {
        boostTimer = Math.min(3.0, boostTimer + 1.0);
        speed = Math.min(maxSpeed + 6, speed + 6);
      }
    }
  });

  shells.forEach((shell) => {
    if (!shell.active) return;
    shell.life -= dt;
    if (shell.target && shell.target.group.visible !== false) {
      const desired = shell.target.group.position.clone().sub(shell.mesh.position);
      desired.y = 0;
      if (desired.lengthSq() > 0.0001) {
        desired.normalize().multiplyScalar(24);
        shell.velocity.lerp(desired, 0.12);
      }
    }
    shell.mesh.position.addScaledVector(shell.velocity, dt);
    shell.mesh.position.y = 0.4;
    if (shell.life <= 0) {
      shell.active = false;
      shell.mesh.visible = false;
      return;
    }
    aiCars.forEach((ai) => {
      if (shell.active && shell.mesh.position.distanceTo(ai.group.position) < 1.8) {
        ai.hitTimer = Math.max(ai.hitTimer, 1.6);
        shell.active = false;
        shell.mesh.visible = false;
      }
    });
  });

  aiCars.forEach((ai) => {
    ai.update(dt);
    boostPads.forEach((pad) => {
      if (pad.mesh.position.distanceTo(ai.group.position) < 3.3) {
        ai.boostTimer = Math.min(2.5, ai.boostTimer + 0.9);
      }
    });
    pickups.forEach((pickup) => {
      if (pickup.active && pickup.mesh.position.distanceTo(ai.group.position) < 2.4) {
        pickup.active = false;
        pickup.cooldown = 4.5;
        pickup.mesh.visible = false;
        ai.boostTimer = Math.min(3.0, ai.boostTimer + 1.2);
      }
    });
  });

  resolveKartAICollisions();
  clampToTrack(kart.position);

  const camOffset = new THREE.Vector3(0, 8, -16);
  camOffset.applyAxisAngle(new THREE.Vector3(0, 1, 0), heading);
  const camTarget = kart.position.clone().add(camOffset);
  camera.position.lerp(camTarget, 0.08);
  camera.lookAt(kart.position.clone().add(new THREE.Vector3(0, 1.8, 0)));
  camera.rotation.z = THREE.MathUtils.lerp(camera.rotation.z, input.steer * (driftBoost ? 0.12 : 0.04), 0.08);

  const trackT = nearestTrackTLocal(kart.position, lastTrackT);
  if (
    raceState.lapCountCooldown <= 0 &&
    speed > 0.5 &&
    crossedStartForward(lastTrackT, trackT, startT) &&
    isNearStartLine(kart.position)
  ) {
    laps += 1;
    raceState.lastLapTime = now - raceState.lapStartTime;
    raceState.lapStartTime = now;
    raceState.lapFlashTimer = 1.4;
    raceState.lapCountCooldown = 2.5;
    const nextLap = laps + 1;
    lapFlashEl.textContent = nextLap <= raceState.totalLaps ? `Lap ${nextLap}` : "Final Lap Complete";
  }
  lastTrackT = trackT;

  const standings = updateResult(now);

  if (raceState.status === "running" && countdownEl.textContent) {
    raceState.goTimer += dt;
    if (raceState.goTimer > 0.6) countdownEl.textContent = "";
  }
  if (raceState.status === "finished") {
    countdownEl.textContent = "";
  }

  if (raceState.status === "running") {
    raceInfoEl.textContent = `Lap ${Math.min(laps + 1, raceState.totalLaps)}/${raceState.totalLaps}  •  Boost ${boostTimer.toFixed(1)}s`;
    statsEl.textContent = "";
  } else if (raceState.status === "finished") {
    raceInfoEl.textContent = `Finished ${laps}/${raceState.totalLaps}  •  Press R to restart`;
    statsEl.textContent = "";
  } else {
    raceInfoEl.textContent = `Get Ready  •  Lap 1/${raceState.totalLaps}`;
    statsEl.textContent = "";
  }

  const currentLapTime = raceState.status === "running" ? now - raceState.lapStartTime : 0;
  timerEl.textContent = `Lap Time: ${formatTime(currentLapTime)}   Last: ${raceState.lastLapTime ? formatTime(raceState.lastLapTime) : "--:--"}`;
  itemEl.textContent = `Item: ${itemState.current ? itemState.current.toUpperCase() : "NONE"}`;
  const standingRows = standings?.racers
    ? standings.racers.map((r, i) => `${i + 1}. ${r.name}`)
    : ["1. You", "2. Azure", "3. Solar", "4. Mint"];
  if (standings?.racers) {
    standingsEl.innerHTML = `<div>Standings</div>${standingRows.map((r) => `<div>${r}</div>`).join("")}`;
  } else {
    standingsEl.innerHTML = `<div>Standings</div>${standingRows.map((r) => `<div>${r}</div>`).join("")}`;
  }

  if (raceState.lapFlashTimer > 0) {
    raceState.lapFlashTimer -= dt;
    lapFlashEl.style.opacity = String(Math.min(1, raceState.lapFlashTimer / 0.5));
  } else {
    lapFlashEl.style.opacity = "0";
  }

  const forwardMax = 34;
  const forwardSpeed = THREE.MathUtils.clamp(speed, 0, forwardMax);
  const mph = Math.round((forwardSpeed / forwardMax) * 250);
  const t = mph / 250;
  const angle = -90 + t * 180;
  speedoNeedleEl.style.transform = `translateX(-50%) rotate(${angle}deg)`;
  if (speed < -0.5) {
    const reverseMph = Math.round((Math.abs(THREE.MathUtils.clamp(speed, -14, 0)) / 14) * 100);
    speedoValueEl.textContent = `R ${reverseMph} mph`;
  } else {
    speedoValueEl.textContent = `${mph} mph`;
  }

  drawMinimap();

  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  resizeMinimap();
}
window.addEventListener("resize", onResize);
resizeMinimap();
