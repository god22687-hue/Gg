import * as THREE from 'three';
import { PlayerPosePayload } from './multiplayer';

/**
 * Detailed articulated 3D Survivor Avatar for Multiplayer Friends.
 * - Multi-part composite silhouette (legs/boots, torso jacket, collar, belt, backpack, arms, head/hair, flashlight).
 * - Grounded bottom-center pivot so feet sit flush on floor y = -floorIdx * 4.0.
 * - Real lightweight SpotLight + volumetric beam cone toggling live with flashlightOn.
 * - Crisp CanvasTexture floating name/number badge above head.
 */
export class RemoteSurvivorAvatar {
  readonly id: string;
  readonly group = new THREE.Group();
  private readonly bodyPivot = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly leftLegPivot = new THREE.Group();
  private readonly rightLegPivot = new THREE.Group();
  private readonly leftArmPivot = new THREE.Group();
  private readonly rightArmPivot = new THREE.Group();
  private readonly flashlightSpot: THREE.SpotLight;
  private readonly flashlightTarget = new THREE.Object3D();
  private readonly beamMesh: THREE.Mesh;
  private readonly lensMat: THREE.MeshStandardMaterial;
  private readonly nameSprite: THREE.Sprite;
  private readonly disposables: { dispose: () => void }[] = [];

  private targetX = 0;
  private targetY = 0;
  private targetZ = 0;
  private targetYaw = 0;
  private targetPitch = 0;
  private floorIdx = 0;
  private crouching = false;
  private flashlightOn = false;
  private hiding = false;
  private walkPhase = 0;

  constructor(id: string, name: string, colorHex: string) {
    this.id = id;
    this.group.add(this.bodyPivot);

    const reg = <T extends { dispose: () => void }>(r: T): T => {
      this.disposables.push(r);
      return r;
    };

    const jacketMat = reg(
      new THREE.MeshStandardMaterial({ color: new THREE.Color(colorHex), roughness: 0.78, metalness: 0.06 }),
    );
    const pantsMat = reg(new THREE.MeshStandardMaterial({ color: 0x22282d, roughness: 0.9, metalness: 0.04 }));
    const bootMat = reg(new THREE.MeshStandardMaterial({ color: 0x151210, roughness: 0.65, metalness: 0.1 }));
    const skinMat = reg(new THREE.MeshStandardMaterial({ color: 0xd4aa8a, roughness: 0.68, metalness: 0.02 }));
    const hairMat = reg(new THREE.MeshStandardMaterial({ color: 0x1b1614, roughness: 0.85 }));
    const packMat = reg(new THREE.MeshStandardMaterial({ color: 0x2e332d, roughness: 0.88 }));
    const metalMat = reg(new THREE.MeshStandardMaterial({ color: 0x9aa4aa, roughness: 0.28, metalness: 0.85 }));

    // Legs & Boots (pivoted at hip y = 0.86)
    const thighGeo = reg(new THREE.CylinderGeometry(0.088, 0.072, 0.72, 10));
    const bootGeo = reg(new THREE.BoxGeometry(0.14, 0.12, 0.24));
    for (const [pivot, ox] of [
      [this.leftLegPivot, -0.115],
      [this.rightLegPivot, 0.115],
    ] as const) {
      pivot.position.set(ox, 0.84, 0);
      const leg = new THREE.Mesh(thighGeo, pantsMat);
      leg.position.set(0, -0.36, 0);
      pivot.add(leg);
      const boot = new THREE.Mesh(bootGeo, bootMat);
      boot.position.set(0, -0.78, 0.04);
      pivot.add(boot);
      this.bodyPivot.add(pivot);
    }

    // Torso (jacket + collar + belt + backpack)
    const torso = new THREE.Mesh(reg(new THREE.BoxGeometry(0.38, 0.56, 0.23)), jacketMat);
    torso.position.set(0, 1.14, 0);
    this.bodyPivot.add(torso);

    const shoulderGeo = reg(new THREE.SphereGeometry(0.095, 10, 8));
    for (const sx of [-0.21, 0.21]) {
      const sh = new THREE.Mesh(shoulderGeo, jacketMat);
      sh.position.set(sx, 1.36, 0);
      this.bodyPivot.add(sh);
    }

    const collar = new THREE.Mesh(reg(new THREE.CylinderGeometry(0.09, 0.115, 0.09, 10)), skinMat);
    collar.position.set(0, 1.44, 0);
    this.bodyPivot.add(collar);

    const belt = new THREE.Mesh(reg(new THREE.BoxGeometry(0.39, 0.06, 0.245)), bootMat);
    belt.position.set(0, 0.87, 0);
    this.bodyPivot.add(belt);

    const backpack = new THREE.Mesh(reg(new THREE.BoxGeometry(0.28, 0.36, 0.15)), packMat);
    backpack.position.set(0, 1.18, -0.17);
    this.bodyPivot.add(backpack);

    // Head (sculpted head + hair cap + eyes)
    this.headGroup.position.set(0, 1.56, 0);
    const skull = new THREE.Mesh(reg(new THREE.SphereGeometry(0.145, 14, 12)), skinMat);
    skull.scale.set(0.95, 1.08, 1.0);
    this.headGroup.add(skull);

    const hair = new THREE.Mesh(
      reg(new THREE.SphereGeometry(0.152, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58)),
      hairMat,
    );
    hair.position.set(0, 0.02, -0.015);
    hair.rotation.x = -0.18;
    this.headGroup.add(hair);

    const eyeGeo = reg(new THREE.SphereGeometry(0.018, 6, 6));
    const eyeMat = reg(new THREE.MeshBasicMaterial({ color: 0x0e1012 }));
    for (const ex of [-0.048, 0.048]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(ex, 0.015, 0.13);
      this.headGroup.add(eye);
    }
    this.bodyPivot.add(this.headGroup);

    // Left Arm (swinging)
    const armGeo = reg(new THREE.CylinderGeometry(0.058, 0.048, 0.54, 8));
    const handGeo = reg(new THREE.SphereGeometry(0.048, 8, 6));
    this.leftArmPivot.position.set(-0.24, 1.36, 0);
    const lArm = new THREE.Mesh(armGeo, jacketMat);
    lArm.position.set(0, -0.25, 0);
    this.leftArmPivot.add(lArm);
    const lHand = new THREE.Mesh(handGeo, skinMat);
    lHand.position.set(0, -0.52, 0);
    this.leftArmPivot.add(lHand);
    this.bodyPivot.add(this.leftArmPivot);

    // Right Arm (raised forward holding a real Flashlight!)
    this.rightArmPivot.position.set(0.24, 1.34, 0);
    const rArm = new THREE.Mesh(armGeo, jacketMat);
    rArm.rotation.x = Math.PI * 0.48;
    rArm.position.set(0, -0.02, 0.24);
    this.rightArmPivot.add(rArm);
    const rHand = new THREE.Mesh(handGeo, skinMat);
    rHand.position.set(0, -0.03, 0.5);
    this.rightArmPivot.add(rHand);

    const torchBody = new THREE.Mesh(reg(new THREE.CylinderGeometry(0.026, 0.022, 0.22, 10)), metalMat);
    torchBody.rotation.x = Math.PI / 2;
    torchBody.position.set(0, -0.01, 0.56);
    this.rightArmPivot.add(torchBody);

    this.lensMat = reg(
      new THREE.MeshStandardMaterial({
        color: 0xfff3d1,
        emissive: 0xffebb8,
        emissiveIntensity: 0,
        roughness: 0.15,
      }),
    );
    const lens = new THREE.Mesh(reg(new THREE.CircleGeometry(0.025, 10)), this.lensMat);
    lens.position.set(0, -0.01, 0.672);
    this.rightArmPivot.add(lens);

    // Lightweight real SpotLight (no shadow map -> zero FPS hit on Android!)
    this.flashlightSpot = new THREE.SpotLight(0xffeec8, 0, 14, Math.PI * 0.2, 0.55, 1.6);
    this.flashlightSpot.castShadow = false;
    this.flashlightSpot.position.set(0, -0.01, 0.68);
    this.flashlightTarget.position.set(0, -0.01, 7.5);
    this.rightArmPivot.add(this.flashlightSpot);
    this.rightArmPivot.add(this.flashlightTarget);
    this.flashlightSpot.target = this.flashlightTarget;

    // Soft additive volumetric cone for visible friend beam in dark corridors
    const beamGeo = reg(new THREE.ConeGeometry(1.15, 5.2, 14, 1, true));
    beamGeo.translate(0, -2.6, 0);
    beamGeo.rotateX(-Math.PI / 2);
    const beamMat = reg(
      new THREE.MeshBasicMaterial({
        color: 0xfff2d2,
        transparent: true,
        opacity: 0.085,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    );
    this.beamMesh = new THREE.Mesh(beamGeo, beamMat);
    this.beamMesh.position.set(0, -0.01, 0.68);
    this.beamMesh.visible = false;
    this.rightArmPivot.add(this.beamMesh);

    this.bodyPivot.add(this.rightArmPivot);

    // Crisp Floating Name Tag Sprite above head
    const spriteTex = reg(createNameSpriteTexture(name, colorHex));
    const spriteMat = reg(new THREE.SpriteMaterial({ map: spriteTex, transparent: true, depthTest: false }));
    this.nameSprite = new THREE.Sprite(spriteMat);
    this.nameSprite.position.set(0, 1.98, 0);
    this.nameSprite.scale.set(1.15, 0.28, 1);
    this.group.add(this.nameSprite);
  }

  get currentFloorIdx(): number {
    return this.floorIdx;
  }

  get currentX(): number {
    return this.group.position.x;
  }

  get currentZ(): number {
    return this.group.position.z;
  }

  get isHiding(): boolean {
    return this.hiding;
  }

  applyPose(pose: PlayerPosePayload, snap = false): void {
    this.targetX = pose.x;
    this.targetY = pose.y;
    this.targetZ = pose.z;
    // Camera yaw faces -Z when yaw=0; avatar model faces +Z, so add PI!
    this.targetYaw = pose.yaw + Math.PI;
    this.targetPitch = pose.pitch;
    this.floorIdx = pose.floorIdx;
    this.crouching = pose.crouching;
    this.flashlightOn = pose.flashlightOn;
    this.hiding = pose.hiding;
    if (snap) {
      this.group.position.set(pose.x, pose.y, pose.z);
      this.group.rotation.y = this.targetYaw;
    }
  }

  update(dt: number): void {
    const prevX = this.group.position.x;
    const prevZ = this.group.position.z;
    this.group.position.x = THREE.MathUtils.damp(this.group.position.x, this.targetX, 12, dt);
    this.group.position.y = THREE.MathUtils.damp(this.group.position.y, this.targetY, 12, dt);
    this.group.position.z = THREE.MathUtils.damp(this.group.position.z, this.targetZ, 12, dt);

    // Shortest-angle yaw interpolation
    let diff = this.targetYaw - this.group.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.group.rotation.y += diff * (1 - Math.exp(-14 * dt));

    const speed = Math.hypot(this.group.position.x - prevX, this.group.position.z - prevZ) / Math.max(dt, 0.001);
    if (speed > 0.25) {
      this.walkPhase += dt * Math.min(11, speed * 3.1);
      const swing = Math.sin(this.walkPhase) * 0.45;
      this.leftLegPivot.rotation.x = swing;
      this.rightLegPivot.rotation.x = -swing;
      this.leftArmPivot.rotation.x = -swing * 0.65;
    } else {
      this.leftLegPivot.rotation.x = THREE.MathUtils.damp(this.leftLegPivot.rotation.x, 0, 10, dt);
      this.rightLegPivot.rotation.x = THREE.MathUtils.damp(this.rightLegPivot.rotation.x, 0, 10, dt);
      this.leftArmPivot.rotation.x = THREE.MathUtils.damp(this.leftArmPivot.rotation.x, 0, 10, dt);
    }

    const targetScaleY = this.crouching ? 0.72 : 1.0;
    this.bodyPivot.scale.y = THREE.MathUtils.damp(this.bodyPivot.scale.y, targetScaleY, 10, dt);
    this.nameSprite.position.y = this.crouching ? 1.56 : 1.98;

    this.headGroup.rotation.x = THREE.MathUtils.damp(
      this.headGroup.rotation.x,
      THREE.MathUtils.clamp(-this.targetPitch, -0.55, 0.55),
      10,
      dt,
    );
    this.rightArmPivot.rotation.x = THREE.MathUtils.damp(
      this.rightArmPivot.rotation.x,
      THREE.MathUtils.clamp(-this.targetPitch * 0.9, -0.65, 0.65),
      10,
      dt,
    );

    const active = this.flashlightOn && !this.hiding;
    this.flashlightSpot.intensity = active ? 3.8 : 0;
    this.lensMat.emissiveIntensity = active ? 3.0 : 0;
    this.beamMesh.visible = active;
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables.length = 0;
  }
}

function createNameSpriteTexture(label: string, colorHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, c.width, c.height);

  ctx.fillStyle = 'rgba(6, 12, 13, 0.82)';
  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(12, 10, 232, 44, 12);
  ctx.fill();
  ctx.stroke();

  ctx.font = 'bold 26px "Cairo", system-ui, sans-serif';
  ctx.fillStyle = '#f2f7f5';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label.slice(0, 14), 128, 33);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
