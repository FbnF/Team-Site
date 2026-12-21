// Small pictures of the parts for the bin, drawn from the same models as the bench.
import * as THREE from "three";
import {RoomEnvironment} from "three/addons/environments/RoomEnvironment.js";
import {make} from "./devices.js";

const W = 200, H = 150;
let renderer = null, scene = null;
function setup() {
  renderer = new THREE.WebGLRenderer({antialias: true, alpha: true, preserveDrawingBuffer: true});
  renderer.setPixelRatio(2);
  renderer.setSize(W, H, false);
  renderer.toneMapping = THREE.NeutralToneMapping;
  scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  const sun = new THREE.DirectionalLight(0xffffff, 1.1);
  sun.position.set(-90, 260, 120);
  scene.add(sun);
}

/** draws `kind` and calls done(url) with the picture, again if its model loads later */
export function picture(kind, done) {
  if (!renderer) setup();
  const box = new THREE.Group();
  const shoot = () => {
    scene.add(box);
    box.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(box), c = b.getCenter(new THREE.Vector3()), size = b.getSize(new THREE.Vector3()).length();
    const cam = new THREE.PerspectiveCamera(26, W / H, 1, 3000);
    cam.position.copy(c).add(new THREE.Vector3(0.55, 0.75, 0.9).normalize().multiplyScalar(size * 2.45));
    cam.lookAt(c);
    renderer.render(scene, cam);
    scene.remove(box);
    done(renderer.domElement.toDataURL());
  };
  const item = make(kind, {id: "pic", shade() {}, redraw: () => setTimeout(shoot), onError() {}, plugged: () => null, holding: () => false});
  item.body.position.set(0, item.body.position.y, 0);
  for (const o of item.hide || []) o.parent?.remove(o);
  box.add(item.body, ...(item.extras || []));
  item.update?.(0);
  shoot();
}
