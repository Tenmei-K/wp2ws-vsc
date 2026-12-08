let params = {
  fps: 0,
};

const axesHelper = new THREE.AxesHelper(1000)

const WORLD_SIZE = 2000;
const WORLD_HALF = WORLD_SIZE / 2;

const MAX_PARTICLE_NUMBER = 120;

let box;
let groundMirror;

let chairPlanes = [];

let pointCloud;
let mirrorPointCloud;
let particles = [];

const loader = new GLTFLoader();
let selfModel;


let socket;
// let users = {};

const headEuler = new THREE.Euler(0, 0, 0, 'YXZ');
let funeralSound = document.createElement("audio");
funeralSound.src = "../sounds/funeral.m4a";
funeralSound.loop = true;
funeralSound.preload = "auto";
funeralSound.crossOrigin = "anonymous";

let audioCtx;
let funeralGainNode;
let currentAudioGain = 0.2;

funeralSound.addEventListener("error", (e) => {
  console.error("音频加载失败，请检查路径:", funeralSound.src, e);
});

function initWebAudio() {
  if (audioCtx) return;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  audioCtx = new AudioContextClass();

  const source = audioCtx.createMediaElementSource(funeralSound);
  funeralGainNode = audioCtx.createGain();
  funeralGainNode.gain.value = currentAudioGain;

  source.connect(funeralGainNode);
  funeralGainNode.connect(audioCtx.destination);
}

function playFuneralAudio() {
  initWebAudio();
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume();
  }
  if (funeralSound.paused) {
    funeralSound.play()
      .then(() => console.log("音频开始播放"))
      .catch((err) => console.warn("等待用户交互后播放音频:", err));
  }
}

window.addEventListener("pointerdown", playFuneralAudio, { capture: true });
window.addEventListener("click", playFuneralAudio, { capture: true });

function setupThree() {
  // scene.add(axesHelper);
  camera.layers.set(0);

  ///// MODEL /////
  loadGLTF("assets/chessPiece.glb", (loadedModel) => {
    selfModel = loadedModel; // 真正赋值给全局变量 selfModel
    console.log("selfModel loaded successfully!");
  });


  createXRScene();

  setupGUI();

  setupWebXR();

  showInstruction(
    "1. On your computer, open <strong>chrome://inspect/#devices</strong> in Chrome.\n" +
    "2. Find this Quest Browser tab and choose <strong>Inspect → Console</strong>.\n" +
    "3. In Quest, choose <strong>Enter VR</strong> and watch for the session log.",
    'console.log("VR session started.");'
  );


  ///// POINTS /////
  getPoints(MAX_PARTICLE_NUMBER);
  // pointCloud = getPoints(MAX_PARTICLE_NUMBER);
  // scene.add(pointCloud);


  // // controls
  // controls = new OrbitControls(camera, renderer.domElement);
  // controls.addEventListener("change", sendViaSocket);

  // environment
  setupEnvironment();

  // socket
  setupSocket();
}

function updateThree() {

  if (!pointCloud || !mirrorPointCloud) return;

  const activeCam = renderer.xr.isPresenting ? renderer.xr.getCamera() : camera;

  ///// MODEL /////
  if (renderer.xr.isPresenting && selfModel) {
    const xrCamera = renderer.xr.getCamera();
    selfModel.position.set(xrCamera.position.x, 0, xrCamera.position.z);
    headEuler.setFromQuaternion(xrCamera.quaternion, 'YXZ');
    selfModel.rotation.y = headEuler.y + Math.PI;
  }

  ///// CHAIR DETECTION /////
  const triggerDistance = 0.5; // 触发距离：0.5 米
  const triggerDistSq = triggerDistance * triggerDistance;
  let isNearAnyChair = false;

  const rawCamY = activeCam.position.y;
  const eyeHeight = (Number.isFinite(rawCamY) && rawCamY > 0.3) ? rawCamY : 1.55;

  for (let i = 0; i < chairPlanes.length; i++) {
    const plane = chairPlanes[i];
    const baseY = plane.userData.baseY ?? 1.1;

    const dx = activeCam.position.x - plane.position.x;
    const dz = activeCam.position.z - plane.position.z;
    const distSq = dx * dx + dz * dz;

    if (distSq < triggerDistSq) {
      isNearAnyChair = true; // ✅ 标记已靠近椅子

      // 1. 靠近时：平滑上升到当前玩家眼睛的高度
      const targetY = Math.max(baseY, eyeHeight - 0.05);
      plane.position.y = THREE.MathUtils.lerp(plane.position.y, targetY, 0.02);

      // 2. 生成火焰粒子
      const spawnPerFrame = 2;
      for (let j = 0; j < spawnPerFrame; j++) {
        if (particles.length >= MAX_PARTICLE_NUMBER) break;

        const localOffset = new THREE.Vector3(
          random(-0.10, 0.10),
          random(-0.14, 0.14),
          random(-0.01, 0.01)
        );
        localOffset.applyQuaternion(plane.quaternion);
        const spawnPos = plane.position.clone().add(localOffset);

        let p = new Particle()
          .setPosition(spawnPos.x, spawnPos.y, spawnPos.z)
          .setVelocity(
            random(-0.002, 0.002),
            random(0.004, 0.012),
            random(-0.002, 0.002)
          );

        particles.push(p);
      }

      // 3. 燃烧时纸张变成暗红焦炭色
      plane.material.color.lerp(new THREE.Color(0x2a0804), 0.05);
    } else {
      // 离开时：降回初始高度并恢复淡鹅黄色
      plane.position.y = THREE.MathUtils.lerp(plane.position.y, baseY, 0.04);
      plane.material.color.lerp(new THREE.Color(0xfff4c2), 0.05);
    }
  }

  // 统一平滑控制音量：靠近任意椅子渐强至 1.0，全部远离后渐弱回 0.15
  const targetVolume = isNearAnyChair ? 1.0 : 0.15;
  currentAudioGain = THREE.MathUtils.lerp(currentAudioGain, targetVolume, 0.05);

  if (funeralGainNode && audioCtx) {
    funeralGainNode.gain.setTargetAtTime(currentAudioGain, audioCtx.currentTime, 0.05);
  }


  // 3. 更新所有存活的火焰粒子
  for (let i = 0; i < particles.length; i++) {
    let p = particles[i];
    p.flow(0.00005);
    p.updatePosition();
    // 火焰持续微弱上升浮力，避免速度衰减成静止
    p.vel.y += 0.00015;
    p.adjustVelocity(-0.01);

    p.updateLifespan();
    if (p.isDone) {
      particles.splice(i, 1);
      i--;
    }
  }

  // 4. 同步顶点缓冲区与火焰渐变色（刚生成偏亮黄白 -> 逐渐变橙红熄灭）
  let positionArray = pointCloud.geometry.attributes.position.array;
  let colorArray = pointCloud.geometry.attributes.color.array;
  let mirrorColorArray = mirrorPointCloud.geometry.attributes.color.array;

  for (let i = 0; i < particles.length; i++) {
    let p = particles[i];
    let ptIndex = i * 3;

    positionArray[ptIndex + 0] = p.pos.x;
    positionArray[ptIndex + 1] = p.pos.y;
    positionArray[ptIndex + 2] = p.pos.z;

    colorArray[ptIndex + 0] = 1.0 * p.lifespan;
    colorArray[ptIndex + 1] = 0.65 * (p.lifespan * p.lifespan);
    colorArray[ptIndex + 2] = 0.15 * (p.lifespan * p.lifespan * p.lifespan);

    mirrorColorArray[ptIndex + 0] = 0.1 * (p.lifespan * p.lifespan);
    mirrorColorArray[ptIndex + 1] = 0.75 * p.lifespan;
    mirrorColorArray[ptIndex + 2] = 1.0 * p.lifespan;
  }

  // pointCloud.geometry.setDrawRange(0, particles.length);
  // pointCloud.geometry.attributes.position.needsUpdate = true;
  // pointCloud.geometry.attributes.color.needsUpdate = true;

  const count = particles.length;
  pointCloud.geometry.setDrawRange(0, count);
  mirrorPointCloud.geometry.setDrawRange(0, count);

  pointCloud.geometry.attributes.position.needsUpdate = true;
  pointCloud.geometry.attributes.color.needsUpdate = true;
  mirrorPointCloud.geometry.attributes.color.needsUpdate = true;

  pointCloud.visible = count > 0;



  ///// POINTS /////

  // // generate more particles
  // if (particles.length < MAX_PARTICLE_NUMBER) {
  //   const x = cos(frame * 0.01) * 1.5;
  //   const y = sin(frame * 0.01) * 1.5 + 1;
  //   let tParticle = new Particle()
  //     .setPosition(x, y, -3)
  //     .setVelocity(random(-0.003, 0.003), random(-0.003, 0.003), random(-0.003, 0.003))
  //   particles.push(tParticle);
  // }


}

function setupChairPlanes() {

  chairPlanes = [];

  // 1. 定义五把椅子的位置（单位：米，可根据你现实中椅子的实际距离微调）
  // 房间总宽 6 米（坐标范围 -3 到 +3），靠四角大约在 ±2.0 ~ ±2.3 米处
  const cornerOffset = 1.0;
  const chairHeight = 1.1;  // 竖立平面中心点离地面的高度（约 1.1 米，刚好在椅背上方或坐姿视线处）

  const chairConfigs = [
    { pos: [-cornerOffset, chairHeight, -cornerOffset], isCenter: false }, // 左前角
    { pos: [cornerOffset, chairHeight, -cornerOffset], isCenter: false }, // 右前角
    { pos: [-cornerOffset, chairHeight, cornerOffset], isCenter: false }, // 左后角
    { pos: [cornerOffset, chairHeight, cornerOffset], isCenter: false }, // 右后角
    { pos: [0, chairHeight, 0], isCenter: true }  // 房间正中间
  ];

  // 2. 创建 A4 尺寸的竖立长方形几何体 (宽 0.21m, 高 0.297m)
  const geometry = new THREE.PlaneGeometry(0.21, 0.297);

  chairConfigs.forEach((cfg) => {
    // 使用双面材质，防止从椅子背后走过时平面直接“隐形”
    const material = new THREE.MeshBasicMaterial({
      color: 0xfff4c2,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9
    });

    const plane = new THREE.Mesh(geometry, material);
    plane.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
    plane.userData.baseY = cfg.pos[1];

    if (cfg.isCenter) {
      // 中间的椅子：默认朝向正面（+Z 方向，即面向进入 VR 时的初始视线方向）
      plane.rotation.set(0, 0, 0);
    } else {
      // 四个角的椅子：保持竖直的同时，水平朝向房间中心 (0, chairHeight, 0)
      plane.lookAt(0, chairHeight, 0);
    }

    scene.add(plane);
    chairPlanes.push(plane)
  });
}

function setupWallCircleMirrors(count = 6) {
  const wallOffset = 2.2; // 略小于房间半宽 3.0，防止和网格线穿模闪烁
  const placedMirrors = []; // 记录已放置镜子的信息，用于防重叠检测

  for (let i = 0; i < count; i++) {
    const radius = random(0.35, 0.7);
    let placed = false;

    for (let attempt = 0; attempt < 50; attempt++) {
      const baseY = random(0.8, 2.5);
      const posAlongWall = random(-2.1, 2.1);
      const wallIndex = Math.floor(random(0, 4)); // 0:前 1:后 2:左 3:右

      // 检查是否与同一面墙上的已有镜子重叠
      const isOverlapping = placedMirrors.some((m) => {
        if (m.wallIndex !== wallIndex) return false;
        const dAlong = posAlongWall - m.posAlongWall;
        const dY = baseY - m.baseY;
        const minDistance = radius + m.radius + 0.15; // 两半径之和 + 15cm 边距
        return (dAlong * dAlong + dY * dY) < (minDistance * minDistance);
      });

      if (!isOverlapping) {
        const mirror = getCircleMirror(radius);

        if (wallIndex === 0) {
          mirror.position.set(posAlongWall, baseY, -wallOffset);
        } else if (wallIndex === 1) {
          mirror.position.set(posAlongWall, baseY, wallOffset);
          mirror.rotation.y = Math.PI;
        } else if (wallIndex === 2) {
          mirror.position.set(-wallOffset, baseY, posAlongWall);
          mirror.rotation.y = Math.PI / 2;
        } else {
          mirror.position.set(wallOffset, baseY, posAlongWall);
          mirror.rotation.y = -Math.PI / 2;
        }

        scene.add(mirror);
        placedMirrors.push({ wallIndex, posAlongWall, baseY, radius });
        placed = true;
        break;
      }
    }

    if (!placed) {
      console.warn(`第 ${i + 1} 面镜子在墙上找不到不重叠的空位，已跳过`);
    }
  }
}

function setupEnvironment() {
  // floating boxes
  for (let i = 0; i < 30; i++) {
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

    box.material.color.set("#c8ffc4")
    box.material.transparent = true;
    box.material.opacity = random(0.4, 0.7);
  }

  setupWallCircleMirrors();

  setupChairPlanes();

}





function createXRScene() {
  // const grid = new THREE.GridHelper(8, 8);
  // scene.add(grid);

  // room
  // room = getRoom();
  // scene.add(room);

  // scene.background = new THREE.Color('#b3f4cf');

  // box = getBox();
  // box.position.set(0, 1.3, -1.15);
  // scene.add(box);

  const light = new THREE.HemisphereLight(0xffffff, 0x7788aa, 2);
  scene.add(light);
}


function getPoints(number) {
  const vertices = new Float32Array(number * 3);
  const normalColors = new Float32Array(number * 3);
  const mirrorColors = new Float32Array(number * 3);

  // geometry
  // const geometry = new THREE.BufferGeometry();

  // attributes
  const drawCount = number; // draw the whole objects

  // 共享同一份位置缓冲区（省一半内存和计算）
  const sharedPosAttr = new THREE.Float32BufferAttribute(vertices, 3);

  // 1. 现实火焰 Geometry
  const normalGeo = new THREE.BufferGeometry();
  normalGeo.setAttribute('position', sharedPosAttr);
  normalGeo.setAttribute('color', new THREE.Float32BufferAttribute(normalColors, 3));
  normalGeo.setDrawRange(0, drawCount);

  // 2. 镜面蓝火 Geometry
  const mirrorGeo = new THREE.BufferGeometry();
  mirrorGeo.setAttribute('position', sharedPosAttr);
  mirrorGeo.setAttribute('color', new THREE.Float32BufferAttribute(mirrorColors, 3));
  mirrorGeo.setDrawRange(0, drawCount);

  const material = new THREE.PointsMaterial({
    vertexColors: true,
    size: 0.03,
    sizeAttenuation: true,
    opacity: 0.85,
    transparent: true,
    depthTest: false,
    blending: THREE.AdditiveBlending
  });

  pointCloud = new THREE.Points(normalGeo, material);
  pointCloud.frustumCulled = false;

  mirrorPointCloud = new THREE.Points(mirrorGeo, material);
  mirrorPointCloud.frustumCulled = false;
  mirrorPointCloud.visible = false; // 默认隐藏，只有镜子拍照时才现身

  scene.add(pointCloud);
  scene.add(mirrorPointCloud);

  // const points = new THREE.Points(geometry, material);
  // points.frustumCulled = false
  // return points;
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

function getCircleMirror(radius = 0.6, mirrorIndex = 0) {
  let geometry = new THREE.CircleGeometry(0.7, 64);

  // Import Reflector from the Three.js addons before using it.
  // See index.html for the import setup!
  let reflector = new Reflector(geometry, {
    clipBias: 0.003,
    textureWidth: 512,
    textureHeight: 512,
    color: 0x777777
  });
  // 关闭 mipmap 生成，减少 GPU 显存带宽消耗
  reflector.getRenderTarget().texture.generateMipmaps = false;

  const _mirrorNormal = new THREE.Vector3();
  const _camToMirror = new THREE.Vector3();
  let lastRenderedFrame = -1;

  const originalOnBeforeRender = reflector.onBeforeRender;
  reflector.onBeforeRender = function (renderer, scene, camera, geometry, material, group) {

    const currentFrame = renderer.info.render.frame;

    // 1. 同一帧内左右眼只渲染一次
    if (lastRenderedFrame === currentFrame) {
      return;
    }

    // 2. 交错帧节流：每面镜子每 3 帧刷新一次（72Hz 下依然有 24fps 流畅倒影，开销降为 1/3）
    if ((currentFrame + mirrorIndex) % 2 !== 0) {
      return;
    }

    // 3. 背面剔除
    this.getWorldDirection(_mirrorNormal);
    _camToMirror.subVectors(this.position, camera.position);
    if (_mirrorNormal.dot(_camToMirror) >= 0) {
      return;
    }

    lastRenderedFrame = currentFrame;

    const currentXrEnabled = renderer.xr.enabled;
    renderer.xr.enabled = false;

    // 1. 镜子拍照前：显示自身棋子 + 隐藏现实橙火 + 显示镜面蓝火
    if (selfModel) {
      selfModel.visible = true;
      selfModel.updateMatrixWorld(true);
    }
    const hasParticles = particles.length > 0;
    if (hasParticles) {
      pointCloud.visible = false;
      mirrorPointCloud.visible = true;
    }

    // 2. 镜子渲染反射纹理
    originalOnBeforeRender.call(this, renderer, scene, camera, geometry, material, group);

    // 3. 镜子拍完照：隐藏自身棋子 + 恢复现实橙火 + 隐藏镜面蓝火
    if (selfModel) selfModel.visible = false;
    if (hasParticles) {
      mirrorPointCloud.visible = false;
      pointCloud.visible = true;
    }
    renderer.xr.enabled = currentXrEnabled;
  };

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
      model.scale.setScalar(180);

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
