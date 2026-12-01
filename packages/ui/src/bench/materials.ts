// Illustrated shading: three-tone toon materials (lit, mid, shade) plus ink outlines, so the bench
// reads like a drawing in a lab notebook rather than a glossy render. Emissive things (LEDs,
// flames, sparks) skip tone mapping so the bloom pass catches them.

import * as THREE from "three";

let ramp: THREE.DataTexture | undefined;

export function toonRamp(): THREE.DataTexture {
  if (!ramp) {
    ramp = new THREE.DataTexture(new Uint8Array([70, 150, 255]), 3, 1, THREE.RedFormat);
    ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
    ramp.needsUpdate = true;
  }
  return ramp;
}

const cache = new Map<string, THREE.MeshToonMaterial>();

export function toon(color: string, extra: THREE.MeshToonMaterialParameters = {}): THREE.MeshToonMaterial {
  const key = color + JSON.stringify(extra);
  let m = cache.get(key);
  if (!m) {
    m = new THREE.MeshToonMaterial({ color: new THREE.Color(color), gradientMap: toonRamp(), ...extra });
    cache.set(key, m);
  }
  return m;
}

export const INK = "#0a0908";

export const COLORS = {
  breadboard: "#e7e1d3",
  breadboardShade: "#cfc7b5",
  hole: "#2b2925",
  railRed: "#c8442f",
  railBlue: "#3b5fa8",
  gold: "#d2a54b",
  metal: "#b9bcbd",
  metalDark: "#7c8184",
  plastic: "#1d1c1a",
  chip: "#161616",
  wax: "#e9dfc8",
  cloth: "#121110",
  servo: "#2f63b8",
  resistor: "#d7c29a",
  copper: "#c8783e",
};

export const WIRE: Record<string, string> = {
  led: "#ff5a26",
  onboard: "#ff5a26",
  pad: "#f2b84b",
  buzzer: "#7aa8ff",
  servo: "#e9e3d6",
  button: "#7fd8bb",
  gnd: "#2c2a26",
};
