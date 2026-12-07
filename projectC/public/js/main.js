let params = {
  fps: 0,
};

const axesHelper = new THREE.AxesHelper(1000)

const WORLD_SIZE = 2000;
const WORLD_HALF = WORLD_SIZE / 2;
let box;
let groundMirror;

const loader = new GLTFLoader();
let selfModel;

let socket;
// let users = {};

const headEuler = new THREE.Euler(0, 0, 0, 'YXZ');


function setupThree() {
  scene.add(axesHelper);
  camera.layers.set(0);

  ///// MODEL /////
  loadGLTF("assets/chessPiece.glb", (loadedModel) => {
    selfModel = loadedModel; // 真正赋值给全局变量 selfModel
    console.log("selfModel loaded successfully!");
  });


  ///// REFLECTOR /////

  // groundMirror = getPlaneMirror();
  // groundMirror.position.set(0, 0, 0);
  // groundMirror.rotation.x = -PI / 2;
  // scene.add(groundMirror);


  createXRScene();

  setupGUI();

  setupWebXR();

  showInstruction(
    "1. On your computer, open <strong>chrome://inspect/#devices</strong> in Chrome.\n" +
    "2. Find this Quest Browser tab and choose <strong>Inspect → Console</strong>.\n" +
    "3. In Quest, choose <strong>Enter VR</strong> and watch for the session log.",
    'console.log("VR session started.");'
  );


  // // controls
  // controls = new OrbitControls(camera, renderer.domElement);
  // controls.addEventListener("change", sendViaSocket);

  // environment
  setupEnvironment();

  // socket
  setupSocket();
}

function updateThree() {
  if (renderer.xr.isPresenting && selfModel) {
    const xrCamera = renderer.xr.getCamera();
    selfModel.position.set(xrCamera.position.x, 0, xrCamera.position.z);
    headEuler.setFromQuaternion(xrCamera.quaternion, 'YXZ');
    selfModel.rotation.y = headEuler.y + Math.PI;
  }
}

function setupEnvironment() {
  // floating boxes
  for (let i = 0; i < 100; i++) {
    let box = getBox();
    scene.add(box);

    box.position.x = random(-WORLD_HALF, WORLD_HALF);
    box.position.y = random(-WORLD_HALF / 2, WORLD_HALF);
    box.position.z = random(-WORLD_HALF, WORLD_HALF);

    box.rotation.x = random(TWO_PI);
    box.rotation.y = random(TWO_PI);
    box.rotation.z = random(TWO_PI);

    const size = random(1, 20);
    box.scale.x = size;
    box.scale.y = size;
    box.scale.z = size;

    box.material.transparent = true;
    box.material.opacity = random(0.4, 0.7);
  }
}





function createXRScene() {
  // const grid = new THREE.GridHelper(8, 8);
  // scene.add(grid);

  // room
  room = getRoom();
  scene.add(room);

  // scene.background = new THREE.Color('#b3f4cf');

  // box = getBox();
  // box.position.set(0, 1.3, -1.15);
  // scene.add(box);

  const light = new THREE.HemisphereLight(0xffffff, 0x7788aa, 2);
  scene.add(light);
}


function getRoom() {
  const geometry = new BoxLineGeometry(6, 6, 6, 10, 10, 10).translate(0, 3, 0);
  const materials = new THREE.LineBasicMaterial({
    color: 0xbcbcbc,
    transparent: true,
    opacity: 0.5,
  });
  const mesh = new THREE.LineSegments(geometry, materials);
  return mesh;
}
function getBox() {
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const material = new THREE.MeshBasicMaterial();
  const mesh = new THREE.Mesh(geometry, material);
  return mesh;
}
function getPlane() {
  const geometry = new THREE.PlaneGeometry(WORLD_HALF * 2, WORLD_HALF * 2, 100, 100);
  const material = new THREE.MeshBasicMaterial({
    wireframe: true,
    side: THREE.DoubleSide
  });
  const mesh = new THREE.Mesh(geometry, material);
  return mesh;
}

function getCircleMirror() {
  let geometry = new THREE.CircleGeometry(400, 640);

  // Import Reflector from the Three.js addons before using it.
  // See index.html for the import setup!
  let reflector = new Reflector(geometry, {
    clipBias: 0.003,
    textureWidth: 1,
    textureHeight: 1,
    color: 0x777777
  });
  return reflector;
}
function getPlaneMirror() {
  let geometry = new THREE.PlaneGeometry(1000, 1000, 50, 50);
  geometry.attributes.position.setUsage(THREE.DynamicDrawUsage);

  let reflector = new Reflector(geometry, {
    clipBias: 0.003,
    textureWidth: 1000,
    textureHeight: 1000,
    color: 0x889999,
  });

  const originalOnBeforeRender = reflector.onBeforeRender;
  reflector.onBeforeRender = function (renderer, scene, camera, geometry, material, group) {
    const currentXrEnabled = renderer.xr.enabled;
    renderer.xr.enabled = false;

    // 1. 镜子拍照前：让模型现身
    if (selfModel) {
      selfModel.visible = true;
      // 强制同步最新的位置和旋转矩阵，防止镜子拍到旧坐标
      selfModel.updateMatrixWorld(true);
    }

    // 2. 镜子渲染反射纹理
    originalOnBeforeRender.call(this, renderer, scene, camera, geometry, material, group);

    // 3. 镜子拍完照：立刻隐身（左右眼渲染时它始终是 false）
    if (selfModel) selfModel.visible = false;

    renderer.xr.enabled = currentXrEnabled;
  };

  return reflector;
}


function setupSocket() {
  socket = io();


  socket.on("connect", function () {
    console.log("Connected. ID: ", socket.id);
  });


  socket.on("message_name", receiveViaSocket);
}
function sendViaSocket() {
  let data = {
    id: socket.id,
    x: Number(camera.position.x.toFixed(2)),
    y: Number(camera.position.y.toFixed(2)),
    z: Number(camera.position.z.toFixed(2))
  };


  socket.emit("message_name", data);
}
function receiveViaSocket(data) {

  if (!users[data.id]) {
    const user = getBox();
    user.material.color.setRGB(random(1), random(1), random(1));
    user.scale.set(200, 200, 200);
    scene.add(user);

    users[data.id] = user;
  }

  // users = {
  //   ABC: {
  //     id: "ABC",
  //     x: 100,
  //     y: 100,
  //     z: 100,
  //   }
  // }

  users[data.id].position.set(data.x, data.y, data.z);

  // console.log(data);

  // otherUser.position.x = data.x;
  // otherUser.position.y = data.y;
  // otherUser.position.z = data.z;
}

function loadGLTF(filepath, onLoaded) { // for selfModel
  // Import GLTFLoader from the Three.js addons before using it.
  // See index.html for the import setup!

  loader.load(
    filepath,
    function (gltfData) {
      // add the whole scene
      const model = gltfData.scene;
      model.scale.setScalar(200);

      model.traverse((child) => {
        if (child.isMesh) {
          child.material.emissive = new THREE.Color("#393939");
          child.material.emissiveIntensity = 1.5;

          child.layers.set(0);
          child.frustumCulled = false;
        }
      });
      model.visible = false;

      // Keep the original materials and textures!
      scene.add(model);
      // 传出模型
      if (onLoaded) onLoaded(model);
    },
    function (xhr) {
      // show loading progress
      if (xhr.total > 0) {
        console.log(`${(xhr.loaded / xhr.total * 100).toFixed(0)}% loaded`);
      } else {
        console.log(`${(xhr.loaded / 1024).toFixed(0)} KB downloaded (total unknown)`);
      }
    },
    function (err) {
      // report loading errors
      console.error("couldn't load the model file", err);
    }
  );
}
