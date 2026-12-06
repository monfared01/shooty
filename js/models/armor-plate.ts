import * as THREE from 'three';

// "Shooter's cut" ballistic plate outline (centred on the origin, facing +z):
// square-ish shoulders with chamfered top corners and a rounded bottom.
export function plateShape(w: number, h: number): THREE.Shape {
  const x = w / 2,
    y = h / 2;
  const ch = w * 0.2; // top corner chamfer
  const r = w * 0.28; // bottom corner radius
  const s = new THREE.Shape();
  s.moveTo(-x + ch, y);
  s.lineTo(x - ch, y);
  s.lineTo(x, y - ch);
  s.lineTo(x, -y + r);
  s.quadraticCurveTo(x, -y, x - r, -y);
  s.lineTo(-x + r, -y);
  s.quadraticCurveTo(-x, -y, -x, -y + r);
  s.lineTo(-x, y - ch);
  s.closePath();
  return s;
}

// Extruded, bevelled plate. Centred on the origin, depth along z.
export function makePlateGeometry(
  w: number,
  h: number,
  depth: number,
  bevel = 0.012,
): THREE.ExtrudeGeometry {
  const geo = new THREE.ExtrudeGeometry(plateShape(w, h), {
    depth: Math.max(0.001, depth - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.translate(0, 0, -(depth - bevel * 2) / 2);
  return geo;
}
