import type * as THREE from 'three';

export interface BoxCollider {
  cx: number;
  cz: number;
  hw: number;
  hd: number;
  minY: number;
  maxY: number;
  active: boolean;
  mesh?: THREE.Object3D;
  rotY?: number;
  /** Optional classification for 2D mini-map rendering */
  kind?: 'floor' | 'wall' | 'obstacle' | 'building' | 'bridge';
}

export interface CylinderCollider {
  x: number;
  z: number;
  minY: number;
  maxY: number;
  radius: number;
  active: boolean;
  /** Optional classification for 2D mini-map rendering */
  kind?: 'npc' | 'prop' | 'building' | 'tree' | 'lantern';
}

export interface StageBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface CollisionResult {
  onGround: boolean;
  fellOut: boolean;
}

export function resolvePlayerCollisions(
  pos: THREE.Vector3,
  vel: THREE.Vector3,
  scale: number,
  boxes: BoxCollider[],
  cylinders: CylinderCollider[],
  resetPos: THREE.Vector3,
  bounds?: StageBounds
): CollisionResult {
  const r = 0.42 * scale;
  const h = 1.72 * scale;
  let onGround = false;
  let fellOut = false;

  // 四輪迭代推擠：確保貼牆角、夾在 NPC 與建築之間時都能穩定推出不穿模
  for (let pass = 0; pass < 4; pass++) {
    // 1. 方塊與旋轉方塊（OBB）碰撞
    for (let i = 0; i < boxes.length; i++) {
      const c = boxes[i];
      if (!c.active) continue;

      const cx = c.mesh ? c.mesh.position.x : c.cx;
      const cz = c.mesh ? c.mesh.position.z : c.cz;
      const ry = c.mesh ? c.mesh.rotation.y : (c.rotY ?? 0);
      const sx = c.mesh ? c.mesh.scale.x : 1;
      const sz = c.mesh ? c.mesh.scale.z : 1;
      const hw = c.hw * sx;
      const hd = c.hd * sz;

      // World -> Local (rotate by -ry around Three.js +Y)
      // Three.js +Y rotation: wx = lx*cos + lz*sin, wz = -lx*sin + lz*cos
      // Inverse (-ry):        lx = dx*cos - dz*sin, lz =  dx*sin + dz*cos
      const dx = pos.x - cx;
      const dz = pos.z - cz;
      const cosR = Math.cos(ry);
      const sinR = Math.sin(ry);
      const lx = dx * cosR - dz * sinR;
      const lz = dx * sinR + dz * cosR;

      if (Math.abs(lx) < hw + r && Math.abs(lz) < hd + r) {
        const boxH = c.maxY - c.minY;
        const stepAllowance = Math.min(0.28 * scale, boxH * 0.46);

        // 踩上頂面
        if (pos.y >= c.maxY - stepAllowance && pos.y <= c.maxY + 0.16 * scale && vel.y <= 0) {
          pos.y = c.maxY;
          vel.y = 0;
          onGround = true;
        }
        // 頭頂碰撞（避免鑽桌底或跳進棋盤夾層時穿頂）
        else if (vel.y > 0 && pos.y < c.minY && pos.y + h > c.minY && pos.y + h < c.minY + 0.45 * scale) {
          pos.y = c.minY - h;
          vel.y = 0;
        }
        // 水平側面推開（完整覆蓋所有垂直重疊範圍）
        else if (pos.y + h > c.minY + 0.04 * scale && pos.y < c.maxY - 0.06 * scale) {
          const penX = hw + r - Math.abs(lx);
          const penZ = hd + r - Math.abs(lz);
          let pushLX = 0;
          let pushLZ = 0;
          if (penX < penZ) {
            pushLX = lx >= 0 ? penX : -penX;
          } else {
            pushLZ = lz >= 0 ? penZ : -penZ;
          }

          // Local -> World (rotate by +ry around Three.js +Y)
          pos.x += pushLX * cosR + pushLZ * sinR;
          pos.z += -pushLX * sinR + pushLZ * cosR;
        }
      }
    }

    // 2. 圓柱體碰撞（NPC、古樹、亭台、大殿、燈籠、丹爐、茶壺、石碑）
    for (let i = 0; i < cylinders.length; i++) {
      const cy = cylinders[i];
      if (!cy.active) continue;
      if (pos.y + h <= cy.minY + 0.04 * scale || pos.y >= cy.maxY - 0.05 * scale) continue;

      const dx = pos.x - cy.x;
      const dz = pos.z - cy.z;
      const minDist = cy.radius + r;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = minDist - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        } else {
          pos.z += minDist;
        }
      }
    }

    // 3. 關卡邊界限制（防止走出戶外岩壁外圍）
    if (bounds) {
      if (pos.x < bounds.minX + r) pos.x = bounds.minX + r;
      if (pos.x > bounds.maxX - r) pos.x = bounds.maxX - r;
      if (pos.z < bounds.minZ + r) pos.z = bounds.minZ + r;
      if (pos.z > bounds.maxZ - r) pos.z = bounds.maxZ - r;
    }
  }

  if (pos.y < -12) {
    pos.copy(resetPos);
    vel.set(0, 0, 0);
    fellOut = true;
  }

  return { onGround, fellOut };
}
