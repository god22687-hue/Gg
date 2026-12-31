import * as THREE from 'three';
import { ItemKind } from './types';
import { MaterialPalette } from './props';

const EXTRA_KEY_COLORS: Record<string, { color: number; emissive: number }> = {
  car_key: { color: 0x62b6d8, emissive: 0x10364a },
  safe_key: { color: 0xe68452, emissive: 0x451a0a },
  guard_key: { color: 0x82d88e, emissive: 0x14381c },
  master_key: { color: 0xffe46b, emissive: 0x5c4a08 },
};

/**
 * Multi-part 3D pickable item meshes for all Phase 3 tools & keys.
 */
export function createPhase3ItemMesh(kind: ItemKind, mat: MaterialPalette): THREE.Group | null {
  const g = new THREE.Group();

  if (kind === 'hammer') {
    const wood = new THREE.MeshStandardMaterial({ color: 0x6b472b, roughness: 0.85, metalness: 0.04 });
    const steel = new THREE.MeshStandardMaterial({ color: 0x8a9396, roughness: 0.36, metalness: 0.86 });
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.02, 0.34, 10), wood);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(0, 0.024, 0);
    handle.castShadow = true;
    g.add(handle);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.048, 0.14), steel);
    head.position.set(0.14, 0.026, 0);
    head.castShadow = true;
    g.add(head);
    const claw = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.018, 0.05), steel);
    claw.position.set(0.145, 0.024, -0.08);
    claw.rotation.y = 0.25;
    g.add(claw);
  } else if (kind === 'wire_cutter') {
    const gripMat = new THREE.MeshStandardMaterial({ color: 0xc24b2c, roughness: 0.62, metalness: 0.08 });
    const jawMat = new THREE.MeshStandardMaterial({ color: 0x768287, roughness: 0.34, metalness: 0.9 });
    for (const sz of [-1, 1]) {
      const h = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.01, 0.22, 8), gripMat);
      h.rotation.z = Math.PI / 2;
      h.rotation.y = sz * 0.18;
      h.position.set(-0.07, 0.018, sz * 0.032);
      g.add(h);
      const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.014, 0.022), jawMat);
      jaw.position.set(0.075, 0.018, sz * 0.012);
      jaw.rotation.y = -sz * 0.22;
      g.add(jaw);
    }
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.026, 10), mat.chrome);
    bolt.position.set(0.035, 0.018, 0);
    g.add(bolt);
  } else if (kind === 'gear') {
    const iron = new THREE.MeshStandardMaterial({ color: 0x9ca4a8, roughness: 0.38, metalness: 0.88, emissive: 0x1e2428, emissiveIntensity: 0.3 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.024, 10, 18), iron);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.028;
    g.add(ring);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.046, 12), mat.darkSteel);
    hub.position.y = 0.028;
    g.add(hub);
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.04, 0.048), iron);
      tooth.position.set(Math.cos(ang) * 0.125, 0.028, Math.sin(ang) * 0.125);
      tooth.rotation.y = -ang;
      g.add(tooth);
    }
  } else if (kind === 'car_battery') {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.2, 0.18),
      new THREE.MeshStandardMaterial({ color: 0x1d2326, roughness: 0.65, metalness: 0.18 }),
    );
    body.position.y = 0.1;
    body.castShadow = true;
    g.add(body);
    const top = new THREE.Mesh(
      new THREE.BoxGeometry(0.29, 0.032, 0.19),
      new THREE.MeshStandardMaterial({ color: 0xb83728, roughness: 0.55 }),
    );
    top.position.y = 0.21;
    g.add(top);
    const termP = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.045, 10), new THREE.MeshStandardMaterial({ color: 0xe64538, metalness: 0.7, roughness: 0.3 }));
    termP.position.set(-0.085, 0.24, 0);
    g.add(termP);
    const termN = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.045, 10), mat.chrome);
    termN.position.set(0.085, 0.24, 0);
    g.add(termN);
  } else if (kind === 'meat') {
    const flesh = new THREE.MeshStandardMaterial({ color: 0x8a2c2c, roughness: 0.68, metalness: 0.04 });
    const bone = new THREE.MeshStandardMaterial({ color: 0xd8d0c0, roughness: 0.75 });
    const steak = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.045, 12), flesh);
    steak.scale.set(1.25, 1, 0.85);
    steak.position.y = 0.026;
    g.add(steak);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.26, 8), bone);
    b.rotation.z = Math.PI / 2;
    b.position.set(0.08, 0.028, 0);
    g.add(b);
  } else if (EXTRA_KEY_COLORS[kind]) {
    const tint = EXTRA_KEY_COLORS[kind];
    const keyMat = new THREE.MeshStandardMaterial({
      color: tint.color,
      roughness: 0.26,
      metalness: 0.9,
      emissive: tint.emissive,
      emissiveIntensity: 0.55,
    });
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.009, 10, 18), keyMat);
    bow.rotation.x = Math.PI / 2;
    bow.position.set(-0.056, 0.014, 0);
    g.add(bow);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.115, 10), keyMat);
    shaft.rotation.z = Math.PI / 2;
    shaft.position.set(0.032, 0.014, 0);
    g.add(shaft);
    const t1 = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.008, 0.028), keyMat);
    t1.position.set(0.068, 0.014, 0.016);
    g.add(t1);
    const t2 = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.008, 0.02), keyMat);
    t2.position.set(0.086, 0.014, 0.012);
    g.add(t2);
  } else {
    return null;
  }

  const hit = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.28, 0.34),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hit.position.y = 0.08;
  g.add(hit);
  return g;
}

/**
 * Detailed Composite 3D Parked Car with:
 * - Hinged openable Trunk (revealing loot inside!)
 * - Hinged openable Hood (engine block + battery slot!)
 * - Breakable Side Glass Window (smashed with hammer/crowbar!)
 */
export function createDetailedCar(
  bodyColor: number,
  mat: MaterialPalette,
): {
  group: THREE.Group;
  trunkPivot: THREE.Group;
  trunkHit: THREE.Mesh;
  trunkItemLocal: THREE.Vector3;
  hoodPivot: THREE.Group;
  hoodHit: THREE.Mesh;
  hoodItemLocal: THREE.Vector3;
  glassMesh: THREE.Mesh;
  glassHit: THREE.Mesh;
  cabinItemLocal: THREE.Vector3;
} {
  const group = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({
    color: bodyColor,
    roughness: 0.22,
    metalness: 0.78,
    clearcoat: 0.92,
    clearcoatRoughness: 0.14,
    reflectivity: 0.92,
  });
  const trim = new THREE.MeshStandardMaterial({ color: 0x16191b, roughness: 0.72, metalness: 0.25 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x151718, roughness: 0.94, metalness: 0.02 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x7ca6b5,
    roughness: 0.06,
    metalness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    reflectivity: 0.95,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    transmission: 0,
  });
  const interiorMat = new THREE.MeshStandardMaterial({ color: 0x262220, roughness: 0.92 });

  // Lower chassis (hollowed trunk/hood bays suggested by raised floor)
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.52, 4.18), paint);
  chassis.position.set(0, 0.58, 0);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  group.add(chassis);

  // Dark inner recess surfaces for trunk & engine bay
  const trunkWell = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.18, 0.85), interiorMat);
  trunkWell.position.set(0, 0.81, -1.55);
  group.add(trunkWell);

  const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.24, 0.78), mat.darkSteel);
  engineBlock.position.set(0, 0.82, 1.48);
  group.add(engineBlock);

  // Bumpers (front + rear)
  for (const sz of [-2.12, 2.12]) {
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.22, 0.18), trim);
    bumper.position.set(0, 0.42, sz);
    group.add(bumper);
  }

  // Headlights (dim glassy) & Taillights (dark ruby)
  const headMat = new THREE.MeshStandardMaterial({ color: 0xc8cfa8, roughness: 0.2, metalness: 0.4, emissive: 0x222618, emissiveIntensity: 0.35 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0x8f2222, roughness: 0.25, emissive: 0x3b0909, emissiveIntensity: 0.5 });
  for (const sx of [-0.68, 0.68]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.06), headMat);
    hl.position.set(sx, 0.68, 2.1);
    group.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.06), tailMat);
    tl.position.set(sx, 0.68, -2.1);
    group.add(tl);
  }

  // Roof + Pillars + Interior Seats
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.09, 1.88), paint);
  roof.position.set(0, 1.46, -0.1);
  roof.castShadow = true;
  group.add(roof);

  for (const sx of [-0.78, 0.78]) {
    const pA = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.68, 0.09), paint);
    pA.position.set(sx, 1.15, 0.88);
    pA.rotation.x = -0.36;
    group.add(pA);
    const pB = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.62, 0.09), trim);
    pB.position.set(sx, 1.14, -0.12);
    group.add(pB);
    const pC = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.68, 0.12), paint);
    pC.position.set(sx, 1.15, -1.04);
    pC.rotation.x = 0.34;
    group.add(pC);
  }

  // Front & rear windshields
  const fGlass = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.64, 0.04), glassMat);
  fGlass.position.set(0, 1.16, 0.92);
  fGlass.rotation.x = -0.36;
  group.add(fGlass);

  const rGlass = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.62, 0.04), glassMat);
  rGlass.position.set(0, 1.15, -1.08);
  rGlass.rotation.x = 0.34;
  group.add(rGlass);

  // Driver seat + passenger seat inside cabin
  for (const sx of [-0.42, 0.42]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.12, 0.5), interiorMat);
    seat.position.set(sx, 0.88, -0.02);
    group.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.1), interiorMat);
    back.position.set(sx, 1.08, -0.24);
    group.add(back);
  }

  // Right non-breakable side glass
  const rightGlass = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.52, 1.65), glassMat);
  rightGlass.position.set(0.79, 1.15, -0.08);
  group.add(rightGlass);

  // Left BREAKABLE side glass window (faces -X, smash with Hammer/Crowbar!)
  const glassMesh = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.52, 1.65), glassMat.clone());
  glassMesh.position.set(-0.79, 1.15, -0.08);
  group.add(glassMesh);
  const glassHit = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.72, 1.75),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  glassHit.position.set(-0.88, 1.15, -0.08);
  group.add(glassHit);

  // 4 Wheels with metallic rims
  const wheelPositions: [number, number][] = [
    [-0.92, 1.28],
    [0.92, 1.28],
    [-0.92, -1.28],
    [0.92, -1.28],
  ];
  for (const [wx, wz] of wheelPositions) {
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 14), rubber);
    tire.rotation.z = Math.PI / 2;
    tire.position.set(wx, 0.34, wz);
    group.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.26, 10), mat.chrome);
    rim.rotation.z = Math.PI / 2;
    rim.position.set(wx, 0.34, wz);
    group.add(rim);
  }

  // Hinged TRUNK lid at rear (-Z)
  const trunkPivot = new THREE.Group();
  trunkPivot.position.set(0, 0.86, -1.16);
  group.add(trunkPivot);
  const trunkLid = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.06, 0.94), paint);
  trunkLid.position.set(0, 0.02, -0.47);
  trunkPivot.add(trunkLid);
  const trunkHit = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 0.48, 1.1),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  trunkHit.position.set(0, 0.08, -0.52);
  trunkPivot.add(trunkHit);

  // Hinged HOOD lid at front (+Z)
  const hoodPivot = new THREE.Group();
  hoodPivot.position.set(0, 0.86, 1.0);
  group.add(hoodPivot);
  const hoodLid = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.06, 1.08), paint);
  hoodLid.position.set(0, 0.02, 0.54);
  hoodPivot.add(hoodLid);
  const hoodHit = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 0.48, 1.2),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hoodHit.position.set(0, 0.08, 0.58);
  hoodPivot.add(hoodHit);

  return {
    group,
    trunkPivot,
    trunkHit,
    trunkItemLocal: new THREE.Vector3(0, 0.92, -1.6),
    hoodPivot,
    hoodHit,
    hoodItemLocal: new THREE.Vector3(0.32, 0.94, 1.5),
    glassMesh,
    glassHit,
    cabinItemLocal: new THREE.Vector3(-0.35, 0.95, 0.05),
  };
}

/**
 * Heavy Backup Diesel Generator Unit for the Basement B1 (needs Gear + Car Battery!).
 */
export function createGeneratorUnit(mat: MaterialPalette): {
  group: THREE.Group;
  interactMesh: THREE.Mesh;
  ledMat: THREE.MeshStandardMaterial;
  gearVisual: THREE.Mesh;
  batVisual: THREE.Mesh;
} {
  const group = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.16, 1.05), mat.darkSteel);
  base.position.y = 0.08;
  group.add(base);

  const housing = new THREE.Mesh(
    new THREE.BoxGeometry(1.45, 0.92, 0.84),
    new THREE.MeshStandardMaterial({ color: 0x3f4e3c, roughness: 0.72, metalness: 0.42 }),
  );
  housing.position.set(-0.08, 0.62, 0);
  housing.castShadow = true;
  group.add(housing);

  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.45, 10), mat.darkSteel);
  exhaust.position.set(0.55, 1.55, -0.22);
  group.add(exhaust);

  // Visible installed gear & battery slots (shown once player inserts them!)
  const gearVisual = new THREE.Mesh(
    new THREE.TorusGeometry(0.16, 0.036, 10, 16),
    new THREE.MeshStandardMaterial({ color: 0xc2cbd0, roughness: 0.35, metalness: 0.85 }),
  );
  gearVisual.position.set(0.05, 0.68, 0.44);
  gearVisual.visible = false;
  group.add(gearVisual);

  const batVisual = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.2, 0.18),
    new THREE.MeshStandardMaterial({ color: 0xc23c2a, roughness: 0.55 }),
  );
  batVisual.position.set(-0.46, 0.58, 0.44);
  batVisual.visible = false;
  group.add(batVisual);

  const ledMat = new THREE.MeshStandardMaterial({
    color: 0xff3b2f,
    emissive: 0xff2211,
    emissiveIntensity: 1.5,
  });
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 10), ledMat);
  led.position.set(0.42, 0.95, 0.43);
  group.add(led);

  const interactMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 1.4, 1.25),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  interactMesh.position.y = 0.72;
  group.add(interactMesh);

  return { group, interactMesh, ledMat, gearVisual, batVisual };
}

/**
 * Unscrewable Wall Electrical Panel / Ventilation Grate (requires Screwdriver Hold).
 */
export function createServicePanel(
  kind: 'elec' | 'vent',
  mat: MaterialPalette,
): {
  group: THREE.Group;
  coverPivot: THREE.Group;
  hitMesh: THREE.Mesh;
  itemLocal: THREE.Vector3;
} {
  const group = new THREE.Group();
  const w = kind === 'elec' ? 0.64 : 0.72;
  const h = kind === 'elec' ? 0.84 : 0.52;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.14), mat.darkSteel);
  group.add(frame);

  const coverPivot = new THREE.Group();
  coverPivot.position.set(-w * 0.5, 0, 0.08);
  group.add(coverPivot);

  const coverMat =
    kind === 'elec'
      ? new THREE.MeshStandardMaterial({ color: 0x526266, roughness: 0.55, metalness: 0.55 })
      : new THREE.MeshStandardMaterial({ color: 0x3b4042, roughness: 0.7, metalness: 0.62 });
  const cover = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, h - 0.04, 0.03), coverMat);
  cover.position.set(w * 0.5, 0, 0);
  coverPivot.add(cover);

  if (kind === 'vent') {
    for (let i = -2; i <= 2; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(w - 0.12, 0.025, 0.05), mat.darkSteel);
      slat.position.set(w * 0.5, i * 0.085, 0.015);
      coverPivot.add(slat);
    }
  } else {
    const warn = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.14, 0.01),
      new THREE.MeshStandardMaterial({ color: 0xdcb438, roughness: 0.6 }),
    );
    warn.rotation.z = Math.PI / 4;
    warn.position.set(w * 0.5, 0.16, 0.022);
    coverPivot.add(warn);
  }

  const hitMesh = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.16, h + 0.16, 0.3),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitMesh.position.z = 0.08;
  group.add(hitMesh);

  return {
    group,
    coverPivot,
    hitMesh,
    itemLocal: new THREE.Vector3(0, -0.1, 0.08),
  };
}

/**
 * Nailed wooden planks barrier across doors or the courtyard escape gate.
 */
export function createWoodenPlanks(width = 1.4): THREE.Group {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b4f35, roughness: 0.9, metalness: 0.04 });
  const nail = new THREE.MeshStandardMaterial({ color: 0x26292c, roughness: 0.5, metalness: 0.8 });
  const heights = [0.82, 1.32, 1.78];
  const tilts = [0.06, -0.05, 0.03];
  heights.forEach((y, i) => {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(width, 0.15, 0.055), wood);
    plank.position.set(0, y, 0.02);
    plank.rotation.z = tilts[i];
    g.add(plank);
    for (const sx of [-width * 0.4, width * 0.4]) {
      const n = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.07, 6), nail);
      n.rotation.x = Math.PI / 2;
      n.position.set(sx, y, 0.04);
      g.add(n);
    }
  });
  return g;
}

/**
 * Fortified Exterior Courtyard Escape Gate with 4 physical removable locks:
 * 1) Wooden Planks (Hammer/Crowbar)
 * 2) Metal Chain (Wire Cutter)
 * 3) Electronic Keypad Lock (Basement Generator ON)
 * 4) Master Padlock (Master Key)
 */
export function createFortifiedEscapeGate(mat: MaterialPalette): {
  group: THREE.Group;
  leftPivot: THREE.Group;
  rightPivot: THREE.Group;
  planksMesh: THREE.Group;
  chainMesh: THREE.Group;
  elecLedMat: THREE.MeshStandardMaterial;
  padlockMesh: THREE.Group;
  interactMesh: THREE.Mesh;
} {
  const group = new THREE.Group();
  const iron = new THREE.MeshStandardMaterial({ color: 0x1b2022, roughness: 0.55, metalness: 0.82 });
  const stone = new THREE.MeshStandardMaterial({ color: 0x3b3d39, roughness: 0.94 });

  // Heavy flanking stone gate pillars
  for (const sz of [-2.4, 2.4]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.75, 4.0, 0.75), stone);
    pillar.position.set(0, 2.0, sz);
    group.add(pillar);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.22, 0.9), stone);
    cap.position.set(0, 4.08, sz);
    group.add(cap);
  }
  const arch = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.35, 5.4), iron);
  arch.position.set(0, 3.6, 0);
  group.add(arch);

  const makeGateLeaf = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(0, 0, side * 2.05);
    group.add(pivot);
    const railBot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 2.02), iron);
    railBot.position.set(0, 0.28, -side * 1.01);
    pivot.add(railBot);
    const railMid = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 2.02), iron);
    railMid.position.set(0, 1.55, -side * 1.01);
    pivot.add(railMid);
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 2.02), iron);
    railTop.position.set(0, 2.85, -side * 1.01);
    pivot.add(railTop);
    for (let i = 0; i < 8; i++) {
      const zOff = -side * (0.14 + i * 0.255);
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 3.05, 8), iron);
      bar.position.set(0, 1.56, zOff);
      pivot.add(bar);
    }
    return pivot;
  };
  const leftPivot = makeGateLeaf(-1);
  const rightPivot = makeGateLeaf(1);

  // Lock 1: Wooden Planks across gate center
  const planksMesh = createWoodenPlanks(2.6);
  planksMesh.rotation.y = Math.PI / 2;
  planksMesh.position.set(0.14, 0, 0);
  group.add(planksMesh);

  // Lock 2: Heavy Metal Chain wrapped around center bars
  const chainMesh = new THREE.Group();
  chainMesh.position.set(0.16, 1.35, 0);
  const chainMat = new THREE.MeshStandardMaterial({ color: 0x8f989e, roughness: 0.4, metalness: 0.9 });
  for (let i = -3; i <= 3; i++) {
    const link = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.018, 6, 12), chainMat);
    link.position.set(0, i * 0.02, i * 0.09);
    link.rotation.y = i % 2 === 0 ? 0 : Math.PI / 2;
    chainMesh.add(link);
  }
  group.add(chainMesh);

  // Lock 3: Electronic Mag-Lock box with status LED
  const elecBox = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.24), mat.darkSteel);
  elecBox.position.set(0.16, 1.75, -0.35);
  group.add(elecBox);
  const elecLedMat = new THREE.MeshStandardMaterial({ color: 0xff3b2f, emissive: 0xff1e10, emissiveIntensity: 1.6 });
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), elecLedMat);
  led.position.set(0.24, 1.82, -0.35);
  group.add(led);

  // Lock 4: Master Golden Padlock
  const padlockMesh = new THREE.Group();
  padlockMesh.position.set(0.18, 1.15, 0);
  const brass = new THREE.MeshStandardMaterial({ color: 0xdfb94c, roughness: 0.28, metalness: 0.92, emissive: 0x3b2c06, emissiveIntensity: 0.45 });
  const pBody = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.14), brass);
  padlockMesh.add(pBody);
  const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.015, 8, 12, Math.PI), mat.chrome);
  shackle.rotation.y = Math.PI / 2;
  shackle.position.y = 0.08;
  padlockMesh.add(shackle);
  group.add(padlockMesh);

  const interactMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 2.8, 3.6),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  interactMesh.position.set(0.15, 1.4, 0);
  group.add(interactMesh);

  return { group, leftPivot, rightPivot, planksMesh, chainMesh, elecLedMat, padlockMesh, interactMesh };
}

/**
 * Heavy Steel Floor Safe (opened with Safe Key -> contains Master Key!).
 */
export function createIronSafe(mat: MaterialPalette): {
  group: THREE.Group;
  doorPivot: THREE.Group;
  hitMesh: THREE.Mesh;
  itemLocal: THREE.Vector3;
} {
  const group = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x262e30, roughness: 0.45, metalness: 0.78 });
  const w = 0.72, h = 0.72, d = 0.62;
  const back = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.06), metal);
  back.position.set(0, h * 0.5, -d * 0.5);
  group.add(back);
  for (const sx of [-1, 1]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.06, h, d), metal);
    s.position.set(sx * (w * 0.5 - 0.03), h * 0.5, 0);
    group.add(s);
  }
  const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), metal);
  top.position.set(0, h - 0.03, 0);
  group.add(top);
  const bot = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), metal);
  bot.position.set(0, 0.03, 0);
  group.add(bot);

  const doorPivot = new THREE.Group();
  doorPivot.position.set(-w * 0.5 + 0.03, h * 0.5, d * 0.5);
  group.add(doorPivot);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(w - 0.06, h - 0.06, 0.05), metal);
  slab.position.set((w - 0.06) * 0.5, 0, 0);
  doorPivot.add(slab);
  const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 16), mat.chrome);
  dial.rotation.x = Math.PI / 2;
  dial.position.set(w * 0.48, 0.04, 0.04);
  doorPivot.add(dial);

  const hitMesh = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.14, h + 0.14, 0.35),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitMesh.position.set(w * 0.46, 0, 0.05);
  doorPivot.add(hitMesh);

  return { group, doorPivot, hitMesh, itemLocal: new THREE.Vector3(0, 0.14, 0.02) };
}

/**
 * Metallic Bear Trap (snaps shut on player's foot -> hold to pry open!).
 */
export function createBearTrap(): {
  group: THREE.Group;
  jawL: THREE.Group;
  jawR: THREE.Group;
  hitMesh: THREE.Mesh;
} {
  const group = new THREE.Group();
  const iron = new THREE.MeshStandardMaterial({ color: 0x3b3532, roughness: 0.62, metalness: 0.82 });
  const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.03, 14), iron);
  pan.position.y = 0.02;
  group.add(pan);

  const makeJaw = (dir: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(dir * 0.18, 0.03, 0);
    group.add(pivot);
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.022, 6, 12, Math.PI), iron);
    arc.rotation.z = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    arc.rotation.x = Math.PI / 2;
    pivot.add(arc);
    for (let i = -2; i <= 2; i++) {
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.06, 5), iron);
      tooth.position.set(dir * 0.16, 0.045, i * 0.07);
      pivot.add(tooth);
    }
    return pivot;
  };
  const jawL = makeJaw(-1);
  const jawR = makeJaw(1);

  const hitMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.25, 0.56),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitMesh.position.y = 0.08;
  group.add(hitMesh);

  return { group, jawL, jawR, hitMesh };
}

/**
 * Massive Mutant Stalker (~2.90m scale) — grotesque hunched broad necrotic torso,
 * raw crimson tumors/wounds, snarling bald sunken-eyed head with jagged teeth,
 * heavy torn olive-brown trousers with worn suspenders, massive clawed hands. ZERO BoxGeometry!
 */
export function createStalkerModel(): {
  group: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  eyeMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0x7e8078, roughness: 0.86, metalness: 0.04 });
  const tumorMat = new THREE.MeshStandardMaterial({ color: 0x621216, roughness: 0.46, metalness: 0.08 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x3f3c2d, roughness: 0.94, metalness: 0.02 });
  const strapMat = new THREE.MeshStandardMaterial({ color: 0x26201a, roughness: 0.88, metalness: 0.08 });
  const teethMat = new THREE.MeshStandardMaterial({ color: 0xdccdb0, roughness: 0.45 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0xffd068, emissive: 0xff5218, emissiveIntensity: 2.2 });

  // Swollen hunched necrotic torso & massive shoulder traps
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), skinMat);
  belly.scale.set(1.12, 1.05, 0.86);
  belly.position.set(0, 1.06, 0.06);
  belly.castShadow = true;
  group.add(belly);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.4, 14, 12), skinMat);
  chest.scale.set(1.22, 1.02, 0.88);
  chest.position.set(0, 1.48, 0.1);
  chest.castShadow = true;
  group.add(chest);

  const hunch = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), skinMat);
  hunch.scale.set(1.15, 0.88, 0.84);
  hunch.position.set(0, 1.72, -0.14);
  group.add(hunch);

  // Raw crimson mutant tumors & open wounds across torso & shoulder
  for (const [tx, ty, tz, sx, sy, sz] of [
    [-0.18, 1.54, 0.36, 0.11, 0.085, 0.07],
    [0.24, 1.38, 0.32, 0.09, 0.11, 0.06],
    [0.32, 1.68, -0.02, 0.12, 0.1, 0.1],
    [-0.1, 1.18, 0.3, 0.08, 0.07, 0.05],
  ]) {
    const tumor = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), tumorMat);
    tumor.scale.set(sx, sy, sz);
    tumor.position.set(tx, ty, tz);
    group.add(tumor);
  }

  // Worn suspender straps over mutant shoulders
  for (const sx of [-0.18, 0.18]) {
    const strap = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.72, 3, 6), strapMat);
    strap.position.set(sx, 1.38, 0.29);
    strap.rotation.x = 0.2;
    group.add(strap);
  }

  // Articulated bald snarling mutant head set into hunched shoulders
  const head = new THREE.Group();
  head.position.set(0, 1.88, 0.22);
  group.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.185, 12, 10), skinMat);
  skull.scale.set(0.92, 1.1, 0.98);
  head.add(skull);

  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.115, 8, 6), skinMat);
  jaw.scale.set(0.95, 0.68, 1.0);
  jaw.position.set(0, -0.11, 0.08);
  jaw.rotation.x = 0.28;
  head.add(jaw);

  const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.2, 3, 6), skinMat);
  brow.rotation.z = Math.PI / 2;
  brow.position.set(0, 0.075, 0.155);
  head.add(brow);

  for (const sx of [-0.062, 0.062]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), eyeMat);
    eye.position.set(sx, 0.022, 0.165);
    head.add(eye);
  }
  for (let i = 0; i < 6; i++) {
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.032, 5), teethMat);
    tooth.rotation.x = Math.PI;
    tooth.position.set(-0.06 + i * 0.024, -0.06, 0.17);
    head.add(tooth);
  }

  // Massive muscular mutant arms + clawed hands
  const makeArm = (sx: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(sx * 0.48, 1.62, 0.08);
    group.add(pivot);
    const delt = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), skinMat);
    pivot.add(delt);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.36, 4, 8), skinMat);
    upper.position.set(sx * 0.04, -0.24, 0.02);
    pivot.add(upper);
    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.092, 0.38, 4, 8), tumorMat);
    fore.position.set(sx * 0.06, -0.58, 0.08);
    fore.rotation.x = -0.24;
    pivot.add(fore);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.095, 7, 7), skinMat);
    hand.scale.set(0.9, 1.15, 0.72);
    hand.position.set(sx * 0.06, -0.82, 0.14);
    pivot.add(hand);
    for (let f = -1.5; f <= 1.5; f += 1) {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.12, 5), tumorMat);
      claw.position.set(sx * 0.06 + f * 0.034, -0.92, 0.17);
      claw.rotation.x = Math.PI + 0.25;
      pivot.add(claw);
    }
    return pivot;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Heavy torn olive-brown trousers + scarred bare feet
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.29, 10, 8), pantsMat);
  pelvis.scale.set(1.12, 0.85, 0.86);
  pelvis.position.set(0, 0.88, 0.02);
  group.add(pelvis);

  const makeLeg = (sx: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(sx * 0.19, 0.86, 0);
    group.add(pivot);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.125, 0.32, 4, 8), pantsMat);
    thigh.position.y = -0.22;
    pivot.add(thigh);
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.32, 4, 8), skinMat);
    shin.position.y = -0.58;
    pivot.add(shin);
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.095, 7, 6), skinMat);
    foot.scale.set(0.95, 0.52, 1.75);
    foot.position.set(0, -0.82, 0.08);
    pivot.add(foot);
    return pivot;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // Subtle menacing eye light cast forward
  const aura = new THREE.PointLight(0xff4c24, 0.65, 5.2, 1.8);
  aura.position.set(0, 1.85, 0.44);
  group.add(aura);

  group.scale.setScalar(1.22); // Imposing massive mutant presence
  return { group, head, leftArm, rightArm, leftLeg, rightLeg, eyeMat };
}

// --- Procedural Organic Animal Textures (SRGBColorSpace for albedo) ---

function makeViperScaleTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  // Earthy olive-brown base
  ctx.fillStyle = '#5a4e36';
  ctx.fillRect(0, 0, 256, 256);
  // Diamondback darker blotches with ochre rims
  for (let y = 0; y < 256; y += 32) {
    for (let x = 0; x < 256; x += 48) {
      const ox = ((y / 32) | 0) % 2 === 0 ? 0 : 24;
      ctx.fillStyle = '#241c13';
      ctx.beginPath();
      ctx.moveTo(x + ox, y + 4);
      ctx.lineTo(x + ox + 16, y + 16);
      ctx.lineTo(x + ox, y + 28);
      ctx.lineTo(x + ox - 16, y + 16);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#9c865a';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.needsUpdate = true;
  return tex;
}

function makeRottweilerCoatTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#151313';
  ctx.fillRect(0, 0, 256, 256);
  // Coarse dark hair strokes + warm rust-tan markings
  for (let i = 0; i < 1200; i++) {
    ctx.strokeStyle = i % 9 === 0 ? 'rgba(130,80,44,0.42)' : 'rgba(34,30,28,0.5)';
    ctx.lineWidth = 1.4;
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 6, y + 10 + Math.random() * 10);
    ctx.stroke();
  }
  // Battle scars & dried blood smudges
  for (let s = 0; s < 7; s++) {
    ctx.strokeStyle = 'rgba(105,14,16,0.68)';
    ctx.lineWidth = 2.2;
    const sx = 24 + Math.random() * 208;
    const sy = 24 + Math.random() * 208;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + 18, sy + (Math.random() - 0.5) * 14);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeOwlFeatherTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#4e3f2f';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 14) {
    for (let x = 0; x < 256; x += 22) {
      const shift = ((y / 14) | 0) % 2 === 0 ? 0 : 11;
      ctx.fillStyle = (x + y) % 3 === 0 ? '#78624a' : '#2d231a';
      ctx.beginPath();
      ctx.ellipse(x + shift, y, 9, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#c4b196';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeSpiderAbdomenTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#110f12';
  ctx.fillRect(0, 0, 256, 256);
  // Crimson widow hourglass / chevron markings
  ctx.fillStyle = '#9c1414';
  ctx.beginPath();
  ctx.moveTo(128, 72);
  ctx.lineTo(156, 128);
  ctx.lineTo(128, 122);
  ctx.lineTo(100, 128);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(128, 186);
  ctx.lineTo(152, 134);
  ctx.lineTo(128, 142);
  ctx.lineTo(104, 134);
  ctx.closePath();
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Feral Guard Hound (~0.90m Rottweiler build) — muscular black-and-tan scarred coat,
 * spiked leather collar with dangling metal chain, glowing red eyes, snarling fanged jaws. ZERO BoxGeometry!
 */
export function createGuardDogModel(): {
  group: THREE.Group;
  legs: THREE.Mesh[];
  head: THREE.Group;
} {
  const group = new THREE.Group();
  const coatTex = makeRottweilerCoatTexture();
  const fur = new THREE.MeshStandardMaterial({ map: coatTex, roughness: 0.9, metalness: 0.04 });
  const tanMat = new THREE.MeshStandardMaterial({ color: 0x7c4c2a, roughness: 0.88, metalness: 0.02 });
  const collarMat = new THREE.MeshStandardMaterial({ color: 0x3b2416, roughness: 0.72, metalness: 0.14 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x868c90, roughness: 0.34, metalness: 0.86 });
  const gumMat = new THREE.MeshStandardMaterial({ color: 0x621416, roughness: 0.48 });
  const fangMat = new THREE.MeshStandardMaterial({ color: 0xe8dcc2, roughness: 0.34 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0xff2b14, emissive: 0xff1600, emissiveIntensity: 2.6 });

  // Muscular barrel chest + tapered hips + arched back
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), fur);
  chest.scale.set(0.95, 1.05, 1.25);
  chest.position.set(0, 0.56, 0.2);
  chest.castShadow = true;
  group.add(chest);

  const belly = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.36, 4, 10), fur);
  belly.rotation.x = Math.PI / 2;
  belly.position.set(0, 0.54, -0.05);
  group.add(belly);

  const hip = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 8), fur);
  hip.scale.set(0.92, 0.96, 1.1);
  hip.position.set(0, 0.56, -0.28);
  group.add(hip);

  // Tan chest markings
  for (const sx of [-0.08, 0.08]) {
    const patch = new THREE.Mesh(new THREE.SphereGeometry(0.085, 6, 6), tanMat);
    patch.scale.set(0.85, 1.1, 0.55);
    patch.position.set(sx, 0.5, 0.42);
    group.add(patch);
  }

  // Spiked leather collar + dangling metal chain links
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.032, 6, 12), collarMat);
  collar.rotation.x = Math.PI * 0.38;
  collar.position.set(0, 0.64, 0.38);
  group.add(collar);
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.068, 5), metalMat);
    spike.position.set(Math.cos(ang) * 0.19, 0.64 + Math.sin(ang) * 0.12, 0.38 + Math.sin(ang) * 0.08);
    spike.rotation.z = ang - Math.PI / 2;
    group.add(spike);
  }
  for (let l = 0; l < 3; l++) {
    const link = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.008, 5, 8), metalMat);
    link.position.set(0, 0.48 - l * 0.044, 0.52);
    link.rotation.y = l % 2 === 0 ? 0 : Math.PI / 2;
    group.add(link);
  }

  // Sculpted snarling Rottweiler head + wide fanged jaw
  const head = new THREE.Group();
  head.position.set(0, 0.69, 0.52);
  group.add(head);
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), fur);
  cranium.scale.set(1.04, 0.96, 1.12);
  head.add(cranium);

  const muzzle = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.12, 4, 8), tanMat);
  muzzle.rotation.x = Math.PI / 2;
  muzzle.position.set(0, -0.025, 0.17);
  head.add(muzzle);

  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 6), gumMat);
  jaw.scale.set(0.95, 0.58, 1.35);
  jaw.position.set(0, -0.095, 0.16);
  jaw.rotation.x = 0.35;
  head.add(jaw);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), metalMat);
  nose.scale.set(1.1, 0.78, 0.9);
  nose.position.set(0, -0.01, 0.25);
  head.add(nose);

  for (const fx of [-0.042, 0.042]) {
    const fTop = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.046, 5), fangMat);
    fTop.rotation.x = Math.PI;
    fTop.position.set(fx, -0.06, 0.21);
    head.add(fTop);
  }

  // Floppy ears & glowing sinister red eyes
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.1, 3, 6), fur);
    ear.position.set(sx * 0.145, 0.06, -0.02);
    ear.rotation.z = sx * -0.45;
    ear.rotation.x = 0.35;
    head.add(ear);
    const brow = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), tanMat);
    brow.position.set(sx * 0.065, 0.08, 0.13);
    head.add(brow);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), eyeMat);
    eye.position.set(sx * 0.068, 0.042, 0.138);
    head.add(eye);
  }

  // Docked muscular Rottweiler tail
  const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.11, 3, 6), fur);
  tail.rotation.x = -0.65;
  tail.position.set(0, 0.64, -0.46);
  group.add(tail);

  // Muscular curved legs with tan paw tips
  const legs: THREE.Mesh[] = [];
  for (const [lx, lz] of [[-0.145, 0.24], [0.145, 0.24], [-0.145, -0.26], [0.145, -0.26]]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.32, 4, 8), fur);
    leg.position.set(lx, 0.24, lz);
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.054, 6, 6), tanMat);
    paw.scale.set(0.95, 0.55, 1.35);
    paw.position.set(0, -0.2, 0.03);
    leg.add(paw);
    group.add(leg);
    legs.push(leg);
  }

  return { group, legs, head };
}

/**
 * Venomous Diamondback Viper (~1.60m S-strike coiled posture) — procedural diamond-scale skin,
 * raised wide triangular viper head, amber slit eyes, gaping mouth with dripping curved fangs & forked tongue!
 * ZERO BoxGeometry.
 */
export function createSnakeModel(): THREE.Group {
  const g = new THREE.Group();
  const scaleTex = makeViperScaleTexture();
  const skin = new THREE.MeshStandardMaterial({ map: scaleTex, roughness: 0.44, metalness: 0.14 });
  const mouthMat = new THREE.MeshStandardMaterial({ color: 0x6c262a, roughness: 0.48 });
  const fangMat = new THREE.MeshStandardMaterial({ color: 0xede2cb, roughness: 0.28 });
  const tongueMat = new THREE.MeshStandardMaterial({ color: 0x3b1214, roughness: 0.45 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0xffc832, emissive: 0xaa6600, emissiveIntensity: 1.6 });

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.46, 0.035, -0.22),
    new THREE.Vector3(-0.18, 0.04, 0.36),
    new THREE.Vector3(0.32, 0.045, 0.24),
    new THREE.Vector3(0.28, 0.06, -0.22),
    new THREE.Vector3(-0.04, 0.14, -0.06),
    new THREE.Vector3(0.02, 0.42, 0.14),
    new THREE.Vector3(0.0, 0.62, 0.06),
  ]);
  const body = new THREE.Mesh(new THREE.TubeGeometry(curve, 26, 0.052, 8, false), skin);
  g.add(body);

  // Tapered tail tip resting on floor
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.22, 6), skin);
  tail.rotation.z = Math.PI * 0.5;
  tail.position.set(-0.56, 0.035, -0.26);
  g.add(tail);

  // Raised wide triangular viper head
  const head = new THREE.Group();
  head.position.set(0.0, 0.64, 0.12);
  g.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), skin);
  skull.scale.set(1.22, 0.68, 1.38);
  head.add(skull);

  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.072, 8, 6), mouthMat);
  jaw.scale.set(0.95, 0.45, 1.25);
  jaw.position.set(0, -0.055, 0.03);
  jaw.rotation.x = 0.48;
  head.add(jaw);

  // Dripping sharp curved fangs
  for (const fx of [-0.036, 0.036]) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.058, 5), fangMat);
    f.rotation.x = Math.PI - 0.18;
    f.position.set(fx, -0.032, 0.1);
    head.add(f);
  }
  // Forked darting tongue
  const tongue = new THREE.Mesh(new THREE.CapsuleGeometry(0.005, 0.11, 2, 4), tongueMat);
  tongue.rotation.x = Math.PI / 2 + 0.15;
  tongue.position.set(0, -0.048, 0.14);
  head.add(tongue);

  // Glowing golden-amber viper eyes
  for (const sx of [-0.068, 0.068]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), eyeMat);
    e.position.set(sx, 0.025, 0.088);
    head.add(e);
  }
  return g;
}

/**
 * Ominous Raven (~0.60m) — glossy blue-black feathered body, curved heavy beak,
 * eerie pale eyes, feathered spread wings (ExtrudeGeometry), fanned tail, talons. ZERO BoxGeometry!
 */
export function createCrowModel(): { group: THREE.Group; wingL: THREE.Mesh; wingR: THREE.Mesh } {
  const group = new THREE.Group();
  const feather = new THREE.MeshStandardMaterial({ color: 0x101318, roughness: 0.68, metalness: 0.18 });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0x262422, roughness: 0.52, metalness: 0.25 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0xd4a6a6, emissive: 0x804242, emissiveIntensity: 1.4 });

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.22, 4, 10), feather);
  body.rotation.x = Math.PI * 0.42;
  group.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), feather);
  head.position.set(0, 0.09, 0.15);
  group.add(head);

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.11, 6), beakMat);
  beak.rotation.x = Math.PI * 0.56;
  beak.position.set(0, 0.082, 0.24);
  group.add(beak);

  for (const sx of [-0.042, 0.042]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.013, 6, 6), eyeMat);
    e.position.set(sx, 0.105, 0.195);
    group.add(e);
  }

  // Fanned tail feathers
  const tailShape = new THREE.Shape();
  tailShape.moveTo(-0.04, 0);
  tailShape.lineTo(0.04, 0);
  tailShape.lineTo(0.11, -0.22);
  tailShape.lineTo(0, -0.26);
  tailShape.lineTo(-0.11, -0.22);
  tailShape.closePath();
  const tailGeo = new THREE.ExtrudeGeometry(tailShape, { depth: 0.012, bevelEnabled: false });
  tailGeo.rotateX(Math.PI / 2);
  const tail = new THREE.Mesh(tailGeo, feather);
  tail.position.set(0, -0.02, -0.14);
  group.add(tail);

  // Curved feathered wings via ExtrudeGeometry (zero BoxGeometry!)
  const wShape = new THREE.Shape();
  wShape.moveTo(0, 0.06);
  wShape.quadraticCurveTo(0.18, 0.14, 0.44, 0.02);
  wShape.lineTo(0.38, -0.11);
  wShape.quadraticCurveTo(0.18, -0.14, 0, -0.08);
  wShape.closePath();
  const wingGeoR = new THREE.ExtrudeGeometry(wShape, { depth: 0.016, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1 });
  wingGeoR.rotateX(Math.PI / 2);
  const wingR = new THREE.Mesh(wingGeoR, feather);
  wingR.position.set(0.06, 0.04, 0.02);
  group.add(wingR);

  const wingL = new THREE.Mesh(wingGeoR, feather);
  wingL.scale.x = -1;
  wingL.position.set(-0.06, 0.04, 0.02);
  group.add(wingL);

  return { group, wingL, wingR };
}

/**
 * Cursed Great Horned Owl (~0.65m) — mottled brown/cream feather texture, ear tufts,
 * staring amber-yellow glowing eyes, curved beak, talons. ZERO BoxGeometry!
 */
export function createOwlModel(): THREE.Group {
  const g = new THREE.Group();
  const tex = makeOwlFeatherTexture();
  const feather = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, metalness: 0.02 });
  const darkFeather = new THREE.MeshStandardMaterial({ color: 0x261e16, roughness: 0.94 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0xffb824, emissive: 0xcc7800, emissiveIntensity: 2.2 });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0x1e1a18, roughness: 0.55 });

  // Plump feathered torso
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.185, 12, 10), feather);
  body.scale.set(0.88, 1.38, 0.85);
  body.position.y = 0.25;
  g.add(body);

  // Folded side wings
  for (const sx of [-0.155, 0.155]) {
    const w = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 8), darkFeather);
    w.scale.set(0.42, 1.85, 1.05);
    w.position.set(sx, 0.26, -0.02);
    w.rotation.z = sx * 0.45;
    g.add(w);
  }

  // Round owl head + signature Great Horned ear tufts
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 10), feather);
  head.scale.set(1.06, 0.92, 0.94);
  head.position.set(0, 0.49, 0.03);
  g.add(head);

  for (const sx of [-1, 1]) {
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.11, 5), darkFeather);
    tuft.position.set(sx * 0.105, 0.6, 0.01);
    tuft.rotation.z = sx * -0.42;
    g.add(tuft);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), eyeMat);
    eye.position.set(sx * 0.055, 0.5, 0.13);
    g.add(eye);
  }
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.072, 5), beakMat);
  beak.rotation.x = Math.PI * 0.68;
  beak.position.set(0, 0.46, 0.15);
  g.add(beak);

  // Perching talons
  for (const sx of [-0.065, 0.065]) {
    const talon = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.08, 3, 5), darkFeather);
    talon.position.set(sx, 0.05, 0.02);
    g.add(talon);
  }
  return g;
}

/**
 * Venomous Scorpion (~0.45m) — armored glossy dark chitin, thick curved pincers,
 * 8 jointed legs, arched segmented venomous tail with dripping stinger! ZERO BoxGeometry!
 */
export function createScorpionModel(): THREE.Group {
  const g = new THREE.Group();
  const chitin = new THREE.MeshStandardMaterial({ color: 0x221716, roughness: 0.36, metalness: 0.24 });
  const venomMat = new THREE.MeshStandardMaterial({ color: 0x628c1c, emissive: 0x3b5c08, emissiveIntensity: 1.4 });

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.22, 4, 10), chitin);
  body.rotation.x = Math.PI / 2;
  body.scale.set(1.18, 1.0, 0.56);
  body.position.set(0, 0.08, 0);
  g.add(body);

  // 2 curved oversized pincers
  for (const sx of [-1, 1]) {
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.08, 0.09, 0.12),
      new THREE.Vector3(sx * 0.19, 0.12, 0.2),
      new THREE.Vector3(sx * 0.16, 0.13, 0.31),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(armCurve, 8, 0.022, 6, false), chitin));
    const claw = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 6), chitin);
    claw.scale.set(0.85, 0.72, 1.48);
    claw.position.set(sx * 0.15, 0.135, 0.34);
    g.add(claw);
  }

  // Arched segmented venomous tail
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.09, -0.14),
    new THREE.Vector3(0, 0.18, -0.26),
    new THREE.Vector3(0, 0.34, -0.2),
    new THREE.Vector3(0, 0.39, -0.05),
    new THREE.Vector3(0, 0.32, 0.05),
  ]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 12, 0.028, 6, false), chitin));
  const stinger = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.075, 5), venomMat);
  stinger.rotation.x = Math.PI - 0.5;
  stinger.position.set(0, 0.29, 0.07);
  g.add(stinger);

  // 8 chitin legs
  for (let i = 0; i < 4; i++) {
    const lz = 0.08 - i * 0.065;
    for (const sx of [-1, 1]) {
      const lc = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * 0.085, 0.08, lz),
        new THREE.Vector3(sx * 0.18, 0.11, lz + 0.02),
        new THREE.Vector3(sx * 0.24, 0.01, lz),
      ]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(lc, 5, 0.01, 4, false), chitin));
    }
  }
  return g;
}

/**
 * Venomous Spider (~0.50m) — glossy black widow with crimson hourglass marking,
 * 8 curved jointed legs, cluster of glassy dark eyes, dripping fangs! ZERO BoxGeometry!
 */
export function createSpiderModel(): THREE.Group {
  const g = new THREE.Group();
  const abTex = makeSpiderAbdomenTexture();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x0f0e11, roughness: 0.34, metalness: 0.22 });
  const abMat = new THREE.MeshStandardMaterial({ map: abTex, roughness: 0.36, metalness: 0.18 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x260808, emissive: 0x550808, emissiveIntensity: 1.2 });

  const abdomen = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), abMat);
  abdomen.scale.set(1.0, 0.92, 1.25);
  abdomen.position.set(0, 0.125, -0.1);
  g.add(abdomen);

  const thorax = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 7), bodyMat);
  thorax.scale.set(1.0, 0.82, 1.12);
  thorax.position.set(0, 0.105, 0.08);
  g.add(thorax);

  for (const fx of [-0.022, 0.022]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.013, 5, 5), eyeMat);
    e.position.set(fx, 0.125, 0.145);
    g.add(e);
  }
  for (let i = 0; i < 4; i++) {
    const lz = 0.09 - i * 0.055;
    for (const sx of [-1, 1]) {
      const lc = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * 0.06, 0.11, lz),
        new THREE.Vector3(sx * 0.18, 0.21, lz + (i - 1.5) * 0.04),
        new THREE.Vector3(sx * 0.27, 0.01, lz + (i - 1.5) * 0.08),
      ]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(lc, 6, 0.011, 4, false), bodyMat));
    }
  }
  return g;
}

/**
 * Courtyard Bare/Pine Tree composite model.
 */
export function createCourtyardTree(bare: boolean): THREE.Group {
  const g = new THREE.Group();
  const bark = new THREE.MeshStandardMaterial({ color: 0x2b231d, roughness: 0.95 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 5.2, 8), bark);
  trunk.position.y = 2.6;
  trunk.castShadow = true;
  g.add(trunk);

  if (bare) {
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2 + 0.4;
      const br = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.11, 2.4, 6), bark);
      br.position.set(Math.cos(ang) * 0.7, 4.1 + (i % 2) * 0.6, Math.sin(ang) * 0.7);
      br.rotation.z = Math.cos(ang) * -0.7;
      br.rotation.x = Math.sin(ang) * 0.7;
      g.add(br);
    }
  } else {
    const pine = new THREE.MeshStandardMaterial({ color: 0x16241a, roughness: 0.92 });
    for (let l = 0; l < 3; l++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(1.9 - l * 0.45, 2.4, 8), pine);
      cone.position.y = 3.2 + l * 1.3;
      g.add(cone);
    }
  }
  return g;
}
