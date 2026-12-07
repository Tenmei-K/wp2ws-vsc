console.log("three.js Version: " + THREE.REVISION);

let container;
let scene, camera, renderer;
let controls;
let time, frame = 0;
const fps = { value: 0, last: 0 };

function initThree() {
  scene = new THREE.Scene();

  const fov = 75;
  const aspectRatio = window.innerWidth / window.innerHeight;
  const near = 0.1;
  const far = 10000;
  camera = new THREE.PerspectiveCamera(fov, aspectRatio, near, far);
  camera.position.z = 0;

  renderer = new THREE.WebGLRenderer();
  // renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  // renderer.setClearColor(0x000000, 0);

  container = document.getElementById("container-three");
  container.appendChild(renderer.domElement);

  controls = new OrbitControls(camera, renderer.domElement);


  setupThree(); // *** 


  renderer.setAnimationLoop(animate);
}

function animate() {
  time = performance.now();
  frame++;
  fps.value = 1000 / (time - fps.last);
  fps.last = time;
  params.fps = fps.value.toFixed(2);
``

  updateThree(); // ***


  pane.refresh(); renderer.render(scene, camera);
}

function showInstruction(text, code = "") {
  const instruction = document.createElement("div");
  instruction.className = "instruction";
  instruction.innerHTML = text;

  if (code) {
    const snippet = document.createElement("pre");
    snippet.className = "instruction-code";
    snippet.textContent = code;
    instruction.appendChild(snippet);
  }

  document.body.appendChild(instruction);
  return instruction;
}