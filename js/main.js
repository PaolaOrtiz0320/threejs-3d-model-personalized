import * as THREE from 'three';
import Stats from 'three/addons/libs/stats.module.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GUI } from 'three/addons/libs/lil-gui.module.min.js';

const manager = new THREE.LoadingManager();

let camera, scene, renderer, stats, object, loader, guiMorphsFolder;
let mixer;
const clock = new THREE.Clock();

// 📌 Modelo base
const BASE_MODEL = 'Paladin_WProp_J_Nordstrom';

// 📌 Lista de animaciones
const assets = [
  'Paladin_WProp_J_Nordstrom',
  'Fast_Run',
  'Martelo_2',
  'Punching',
  'Double_Dagger_Stab',
  'Boxing'
];

// Guardamos las animaciones
const animationClips = {};
let activeAction;

const params = {
  animation: BASE_MODEL
};

init();

function init() {
  const container = document.createElement('div');
  document.body.appendChild(container);

  camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 1, 2000);
  camera.position.set(100, 200, 300);

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0xa0a0a0);
  scene.fog = new THREE.Fog(0xa0a0a0, 200, 1000);

  const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 5);
  hemiLight.position.set(0, 200, 0);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xffffff, 5);
  dirLight.position.set(0, 200, 100);
  dirLight.castShadow = true;
  dirLight.shadow.camera.top = 180;
  dirLight.shadow.camera.bottom = -100;
  dirLight.shadow.camera.left = -120;
  dirLight.shadow.camera.right = 120;
  scene.add(dirLight);

  // Plano del suelo
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2000, 2000),
    new THREE.MeshPhongMaterial({ color: 0x999999, depthWrite: false })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.receiveShadow = true;
  scene.add(mesh);

  const grid = new THREE.GridHelper(2000, 20, 0x000000, 0x000000);
  grid.material.opacity = 0.2;
  grid.material.transparent = true;
  scene.add(grid);

  loader = new FBXLoader(manager);

  // Cargar modelo base
  loadBaseModel(BASE_MODEL);

  // Cargar animaciones extra
  assets.forEach(anim => {
    if (anim !== BASE_MODEL) {
      loadAnimation(anim);
    }
  });

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setAnimationLoop(animate);
  renderer.shadowMap.enabled = true;
  container.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 100, 0);
  controls.update();

  window.addEventListener('resize', onWindowResize);

  // stats
  stats = new Stats();
  container.appendChild(stats.dom);

  // 📌 GUI: en vez de recargar modelo → reproducir animación
  const gui = new GUI();
  gui.add(params, 'animation', assets).onChange(function (value) {
    playAnimation(value);
  });

  guiMorphsFolder = gui.addFolder('Morphs').hide();

  // 📌 Teclas 1-6 → reproducir animación
  window.addEventListener('keydown', (event) => {
    const key = event.key;
    if (key >= '1' && key <= '6') {
      const index = parseInt(key) - 1;
      if (assets[index]) {
        params.animation = assets[index];
        playAnimation(params.animation);
      }
    }
  });
}

// 📌 Cargar modelo base
function loadBaseModel(asset) {
  loader.load('models/fbx/' + asset + '.fbx', function (group) {
    object = group;

    // Escalado dinámico
    const box = new THREE.Box3().setFromObject(object);
    const size = box.getSize(new THREE.Vector3());
    const desiredHeight = 200;
    const scaleFactor = desiredHeight / size.y;
    object.scale.setScalar(scaleFactor);

    // Recentrar
    const newBox = new THREE.Box3().setFromObject(object);
    const center = newBox.getCenter(new THREE.Vector3());
    object.position.sub(center);
    object.position.y += newBox.getSize(new THREE.Vector3()).y / 2;

    camera.position.set(100, 200, 300);
    camera.lookAt(0, newBox.getSize(new THREE.Vector3()).y / 2, 0);

    mixer = new THREE.AnimationMixer(object);

    if (group.animations && group.animations.length) {
      animationClips[asset] = group.animations[0];
      playAnimation(asset);
    }

    scene.add(object);
    console.log("✅ Modelo base cargado:", asset);
  });
}

// 📌 Cargar solo animaciones
function loadAnimation(asset) {
  loader.load('models/fbx/' + asset + '.fbx', function (group) {
    if (group.animations && group.animations.length) {
      animationClips[asset] = group.animations[0];
      console.log("💾 Animación importada:", asset);
    } else {
      console.warn("⚠ El archivo no contiene animaciones:", asset);
    }
  });
}

// 📌 Reproducir animación
function playAnimation(name) {
  if (!mixer || !animationClips[name]) {
    console.warn("⚠ No se encontró animación:", name);
    return;
  }

  if (activeAction) activeAction.stop();

  const action = mixer.clipAction(animationClips[name]);
  action.reset().fadeIn(0.2).play();
  activeAction = action;

  console.log("▶ Reproduciendo animación:", name);
}

function onWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

function animate() {
  const delta = clock.getDelta();
  if (mixer) mixer.update(delta);
  renderer.render(scene, camera);
  stats.update();
}
