import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { createCatGait } from "./cat-rig.js";

export function mountCatScene(canvas, mode){
  const playMode = mode === "play";
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let disposed = false;
  const scene = new THREE.Scene();
  const stage = new THREE.Group();
  stage.scale.setScalar(playMode ? 1 : .78);
  scene.add(stage);
  const camera = playMode ? new THREE.OrthographicCamera(-1,1,1,-1,.1,50) : new THREE.PerspectiveCamera(38,1,.1,100);
  camera.position.set(...(playMode ? [0,1.08,5.8] : [1,1.35,6.1]));
  let trackHalfWidth = 6;
  const deskLaneZ = .87;
  const exits = { [-1]: -6, 1: 3.8 };
  const edgeRay = new THREE.Raycaster();
  const viewportEdge = new THREE.Vector2();

  function computeSceneX(){
    const w = canvas.clientWidth || window.innerWidth;
    if(playMode) return 0;
    if(w < 680) return 0.05;
    if(w < 980) return 0.85;
    return 2.15;
  }

  const renderer = new THREE.WebGLRenderer({ canvas, antialias:true, alpha:true, powerPreference:"low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
  renderer.shadowMap.enabled = !playMode;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  function sizeNow(){
    const w = Math.max(1, canvas.clientWidth);
    const h = Math.max(1, canvas.clientHeight);
    renderer.setSize(w, h, false);
    if(playMode){
      const pixelsPerUnit = w < 681 ? 86 : 108;
      trackHalfWidth = w / (2*pixelsPerUnit);
      camera.left = -trackHalfWidth;
      camera.right = trackHalfWidth;
      camera.top = (h-14)/pixelsPerUnit;
      camera.bottom = -14/pixelsPerUnit;
      camera.lookAt(0,0,0);
    } else {
      camera.aspect = w/h;
      camera.lookAt(0,w < 680 ? 1.41 : .55,0);
      stage.position.x = computeSceneX();
      stage.scale.setScalar(Math.min(.78,1.36*camera.aspect));
    }
    camera.updateProjectionMatrix();
    if(!playMode){
      camera.updateMatrixWorld();
      for(const side of [-1,1]){
        edgeRay.setFromCamera(viewportEdge.set(side,0),camera);
        const {origin,direction} = edgeRay.ray;
        const edgeX = origin.x + direction.x * ((deskLaneZ*stage.scale.z-origin.z)/direction.z);
        const localEdgeX = (edgeX-stage.position.x)/stage.scale.x;
        exits[side] = side*Math.max(2.75,side*localEdgeX + .95);
      }
    }
  }

  scene.add(new THREE.AmbientLight(0x3a4560, 0.58));
  scene.add(new THREE.HemisphereLight(0xffe4c4, 0x0e1220, 0.45));
  const key = new THREE.DirectionalLight(playMode ? 0xffe5db : 0xffd7a6, playMode ? 2.15 : 1.55);
  key.position.set(5, 5.5, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(512, 512);
  key.shadow.radius = 5;
  key.shadow.camera.left=-6; key.shadow.camera.right=6;
  key.shadow.camera.top=6; key.shadow.camera.bottom=-6;
  key.shadow.bias = -0.0004;
  scene.add(key);
  const warm = new THREE.PointLight(0xffb470, .75, 14, 2);
  warm.position.set(1.8, 1.7, 2.6);
  scene.add(warm);
  const coolRim = new THREE.DirectionalLight(0x5a8fce, 0.7);
  coolRim.position.set(-6, 3, -4);
  scene.add(coolRim);
  const fill = new THREE.DirectionalLight(0xffd9b0, 0.45);
  fill.position.set(-2, 4, 6);
  scene.add(fill);

  function roundRect(g,x,y,w,h,r){ g.beginPath(); g.moveTo(x+r,y); g.arcTo(x+w,y,x+w,y+h,r); g.arcTo(x+w,y+h,x,y+h,r); g.arcTo(x,y+h,x,y,r); g.arcTo(x,y,x+w,y,r); g.closePath(); }

  function woodTexture(){
    const c = document.createElement("canvas");
    c.width = 768; c.height = 384;
    const g = c.getContext("2d");
    const pixels = g.createImageData(c.width, c.height);
    let seed = 39257;
    for(let y = 0; y < c.height; y++){
      for(let x = 0; x < c.width; x++){
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        // Long, irregular pores follow the broad growth rings in the oak.
        const u = x / c.width;
        const wave = y + 14 * Math.sin(u * 6 + y * .018) + 6 * Math.sin(u * 13 - y * .04);
        const ring = Math.sin(wave * .108 + Math.sin(wave * .033) * 1.9);
        const pores = Math.pow(Math.max(0, Math.sin(wave * .46 + Math.sin(x * .034))), 6);
        const grain = ring * 9 - pores * (3 + 3 * Math.sin(x * .08)) + (seed / 4294967296 - .5) * 3;
        const i = (y * c.width + x) * 4;
        pixels.data[i] = 170 + grain;
        pixels.data[i+1] = 122 + grain * .82;
        pixels.data[i+2] = 75 + grain * .65;
        pixels.data[i+3] = 255;
      }
    }
    g.putImageData(pixels, 0, 0);
    const texture = new THREE.CanvasTexture(c);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    return texture;
  }

  if(!playMode){
    const desk = new THREE.Mesh(
      new THREE.BoxGeometry(26, 0.4, 8),
      new THREE.MeshStandardMaterial({ map:woodTexture(), roughness:0.74 })
    );
    desk.position.y = -0.2;
    desk.receiveShadow = true;
    scene.add(desk);
  }

  /* --- Modelo 3D de Laptop Realista (estilo MacBook Pro Space Gray) --- */
  function buildLaptop(){
    const laptop = new THREE.Group();

    const aluMat = new THREE.MeshStandardMaterial({
      color: 0x565f70,
      roughness: 0.32,
      metalness: 0.72
    });
    const aluDarkMat = new THREE.MeshStandardMaterial({
      color: 0x2c3340,
      roughness: 0.42,
      metalness: 0.60
    });
    const wellMat = new THREE.MeshStandardMaterial({
      color: 0x12161f,
      roughness: 0.65,
      metalness: 0.25
    });
    const keycapMat = new THREE.MeshStandardMaterial({
      color: 0x1b202c,
      roughness: 0.52,
      metalness: 0.15
    });
    const bezelMat = new THREE.MeshStandardMaterial({
      color: 0x0b0e14,
      roughness: 0.22,
      metalness: 0.15
    });

    // Base inferior oscura + patitas de apoyo
    const underBase = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.03, 1.44), aluDarkMat);
    underBase.position.y = 0.025;
    underBase.castShadow = true;
    underBase.receiveShadow = true;
    laptop.add(underBase);

    const footGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.014, 16);
    const footMat = new THREE.MeshStandardMaterial({ color: 0x0f1218, roughness: 0.9 });
    [[-0.86, 0.007, -0.56], [0.86, 0.007, -0.56], [-0.86, 0.007, 0.56], [0.86, 0.007, 0.56]].forEach(([fx, fy, fz]) => {
      const foot = new THREE.Mesh(footGeo, footMat);
      foot.position.set(fx, fy, fz);
      laptop.add(foot);
    });

    // Cuerpo principal de aluminio (mantiene la altura superior en ~0.168 para que el gato pise exacto)
    const baseCore = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.115, 1.50), aluMat);
    baseCore.position.y = 0.095;
    baseCore.castShadow = true;
    baseCore.receiveShadow = true;
    laptop.add(baseCore);

    // Biseles laterales redondeados para suavizar el perfil del chasis
    const sideEdgeGeo = new THREE.CylinderGeometry(0.056, 0.056, 1.50, 16);
    sideEdgeGeo.rotateX(Math.PI / 2);
    [-1.08, 1.08].forEach((sx) => {
      const edge = new THREE.Mesh(sideEdgeGeo, aluMat);
      edge.position.set(sx, 0.095, 0);
      edge.scale.set(0.35, 1, 1);
      laptop.add(edge);
    });

    // Superficie superior cepillada (deck)
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(2.14, 0.016, 1.48),
      new THREE.MeshStandardMaterial({ color: 0x5e6778, roughness: 0.30, metalness: 0.70 })
    );
    deck.position.y = 0.158;
    deck.receiveShadow = true;
    laptop.add(deck);

    // Muesca frontal para levantar la pantalla (lip notch)
    const lipNotch = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.026, 0.04), aluDarkMat);
    lipNotch.position.set(0, 0.148, 0.738);
    laptop.add(lipNotch);

    // Cavidad hundida del teclado
    const keebWell = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.006, 0.78), wellMat);
    keebWell.position.set(0, 0.164, -0.14);
    laptop.add(keebWell);

    // Las teclas comparten dos geometrías y se dibujan por lotes.
    const keyRows = 6;
    const keyCols = 14;
    const wellW = 1.60;
    const wellD = 0.73;
    const stepX = wellW / keyCols;
    const stepZ = wellD / keyRows;
    const stdKeyGeo = new THREE.BoxGeometry(stepX * 0.84, 0.012, stepZ * 0.80);
    const fnKeyGeo  = new THREE.BoxGeometry(stepX * 0.84, 0.010, stepZ * 0.52);
    const fnKeys = new THREE.InstancedMesh(fnKeyGeo, keycapMat, keyCols);
    const stdKeys = new THREE.InstancedMesh(stdKeyGeo, keycapMat, (keyRows - 1) * keyCols - 5);
    const keyMatrix = new THREE.Matrix4();
    let stdIndex = 0;

    for(let r = 0; r < keyRows; r++){
      const kz = -0.14 - wellD / 2 + (r + 0.5) * stepZ;
      for(let c = 0; c < keyCols; c++){
        // Barra espaciadora en la última fila
        if(r === keyRows - 1 && c >= 4 && c <= 8){
          if(c === 6){
            const spaceGeo = new THREE.BoxGeometry(stepX * 4.85, 0.012, stepZ * 0.82);
            const spaceKey = new THREE.Mesh(spaceGeo, keycapMat);
            spaceKey.position.set(0, 0.170, kz);
            laptop.add(spaceKey);
          }
          continue;
        }
        const kx = -wellW / 2 + (c + 0.5) * stepX;
        keyMatrix.makeTranslation(kx, 0.170, kz);
        if(r === 0) fnKeys.setMatrixAt(c, keyMatrix);
        else stdKeys.setMatrixAt(stdIndex++, keyMatrix);
      }
    }
    laptop.add(fnKeys, stdKeys);

    // Rejillas de altavoces laterales
    function speakerTexture(){
      const c = document.createElement("canvas"); c.width = 64; c.height = 256;
      const g = c.getContext("2d");
      g.fillStyle = "#5e6778"; g.fillRect(0, 0, 64, 256);
      g.fillStyle = "#1c222e";
      for(let y = 16; y < 240; y += 6){
        for(let x = 10; x < 54; x += 6){
          g.fillRect(x, y, 2, 2);
        }
      }
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    }
    const spkMat = new THREE.MeshStandardMaterial({ map: speakerTexture(), roughness: 0.4, metalness: 0.6 });
    [-0.95, 0.95].forEach((sx) => {
      const spk = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.76), spkMat);
      spk.rotation.x = -Math.PI / 2;
      spk.position.set(sx, 0.167, -0.14);
      laptop.add(spk);
    });

    // Trackpad de cristal esmerilado con marco sutil
    const padBorder = new THREE.Mesh(
      new THREE.PlaneGeometry(0.68, 0.43),
      new THREE.MeshStandardMaterial({ color: 0x3b4252, roughness: 0.4, metalness: 0.6 })
    );
    padBorder.rotation.x = -Math.PI / 2;
    padBorder.position.set(0, 0.167, 0.47);
    laptop.add(padBorder);

    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(0.66, 0.41),
      new THREE.MeshStandardMaterial({ color: 0x4e5668, roughness: 0.24, metalness: 0.58 })
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(0, 0.168, 0.47);
    laptop.add(pad);

    // Bisagra cilíndrica central
    const clutchGeo = new THREE.CylinderGeometry(0.036, 0.036, 1.42, 20);
    clutchGeo.rotateZ(Math.PI / 2);
    const clutch = new THREE.Mesh(clutchGeo, wellMat);
    clutch.position.set(0, 0.145, -0.71);
    laptop.add(clutch);

    function screenTexture(){
      const c=document.createElement("canvas"); c.width=512; c.height=320;
      const g=c.getContext("2d");
      const grd=g.createLinearGradient(0,0,512,320);
      grd.addColorStop(0,"#0a0f18"); grd.addColorStop(0.5,"#0e1522"); grd.addColorStop(1,"#080c14");
      g.fillStyle=grd; g.fillRect(0,0,512,320);
      // Sidebar del IDE
      g.fillStyle="#080b12"; g.fillRect(0,28,82,292);
      g.fillStyle="rgba(255,255,255,0.05)"; g.fillRect(82,28,1,292);
      for(let i=0;i<9;i++){
        g.fillStyle = i===2 ? "rgba(107,155,195,0.35)" : "rgba(148,163,184,0.18)";
        roundRect(g, 12, 42 + i*20, 42 + (i%3)*10, 6, 2); g.fill();
      }
      // Barra superior de ventana
      g.fillStyle="#111826"; g.fillRect(0,0,512,28);
      ["#ff5f56","#ffbd2e","#27c93f"].forEach((col,i)=>{ g.fillStyle=col; g.beginPath(); g.arc(18+i*18,14,4.5,0,7); g.fill(); });
      // Líneas de código limpias y equilibradas
      const palette=["#6b9bc3","#c8794b","#7ee787","#d2a8ff","#9aa3ba","#79c0ff"];
      let y=50;
      for(let row=0; row<15; row++){
        // Número de línea
        g.fillStyle="rgba(138,147,171,0.25)";
        g.fillRect(94, y+1, 8, 5);
        let x=114 + (row%4===0 ? 0 : row%2===0 ? 18 : 32);
        const segs=2+(row%3);
        for(let s=0;s<segs;s++){
          const w=22+((row*29 + s*43)%74);
          g.fillStyle=palette[(row+s)%palette.length]; g.globalAlpha=0.72;
          roundRect(g, x, y, w, 6.5, 2); g.fill();
          x+=w+10; if(x>475) break;
        }
        y+=16;
      }
      g.globalAlpha=.06;
      const shine=g.createLinearGradient(90,0,420,320);
      shine.addColorStop(0,"rgba(255,255,255,0)");
      shine.addColorStop(.48,"rgba(255,255,255,.35)");
      shine.addColorStop(1,"rgba(255,255,255,0)");
      g.fillStyle=shine; g.fillRect(0,0,512,320);
      g.globalAlpha=1;
      const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; return t;
    }

    function screenOffTexture(){
      const c=document.createElement("canvas"); c.width=512; c.height=320;
      const g=c.getContext("2d");
      const grd=g.createLinearGradient(0,0,512,320);
      grd.addColorStop(0,"#05070b"); grd.addColorStop(.48,"#0d121b"); grd.addColorStop(1,"#040508");
      g.fillStyle=grd; g.fillRect(0,0,512,320);
      g.globalAlpha=.045;
      g.fillStyle="#fff6df"; g.beginPath(); g.ellipse(210,118,170,18,-.35,0,Math.PI*2); g.fill();
      g.globalAlpha=1;
      const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; return t;
    }

    const scrTex = screenTexture();
    const scrOffTex = screenOffTexture();
    const screenOffMat = new THREE.MeshStandardMaterial({
      map: scrOffTex,
      roughness: 0.18,
      metalness: 0.08
    });
    const screenOnMat = new THREE.MeshStandardMaterial({
      map: scrTex,
      emissiveMap: scrTex,
      emissive: 0xffffff,
      emissiveIntensity: 0,
      roughness: 0.20,
      metalness: 0.05,
      transparent: true,
      opacity: 0
    });

    const hinge = new THREE.Group();
    hinge.position.set(0, 0.145, -0.72);

    // Carcasa trasera de aluminio más delgada y elegante
    const lid = new THREE.Mesh(new THREE.BoxGeometry(2.14, 1.38, 0.042), aluMat);
    lid.position.y = 0.69;
    lid.castShadow = true;

    // Marco frontal de cristal negro (bezel)
    const bezel = new THREE.Mesh(new THREE.PlaneGeometry(2.10, 1.34), bezelMat);
    bezel.position.set(0, 0.69, 0.022);

    // Panel LCD (con biseles delgados modernos)
    const scrOff = new THREE.Mesh(new THREE.PlaneGeometry(1.98, 1.22), screenOffMat);
    scrOff.position.set(0, 0.68, 0.023);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.98, 1.22), screenOnMat);
    scr.position.set(0, 0.68, 0.025);

    // Cámara web superior en el bisel
    const webcamLens = new THREE.Mesh(
      new THREE.CircleGeometry(0.012, 14),
      new THREE.MeshBasicMaterial({ color: 0x1a2636 })
    );
    webcamLens.position.set(0, 1.32, 0.024);

    const screenGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.08, 1.32),
      new THREE.MeshBasicMaterial({ color:0x6b9bc3, transparent:true, opacity:0, depthWrite:false, blending:THREE.AdditiveBlending })
    );
    screenGlow.position.set(0, 0.68, 0.03);

    hinge.add(lid);
    hinge.add(bezel);
    hinge.add(scrOff);
    hinge.add(scr);
    hinge.add(webcamLens);
    hinge.add(screenGlow);
    hinge.rotation.x = -0.28;
    laptop.add(hinge);

    // Luz de pantalla suave y realista
    const screenLight = new THREE.PointLight(0x7aa6d2, 0, 3.8, 2);
    screenLight.position.set(0, 0.85, -0.22);
    laptop.add(screenLight);

    // Micro-LED de estado discreto
    const powerLedMat = new THREE.MeshBasicMaterial({ color:0x1b222c });
    const powerLed = new THREE.Mesh(new THREE.SphereGeometry(0.008, 10, 8), powerLedMat);
    powerLed.position.set(0.96, 0.168, 0.62);
    laptop.add(powerLed);

    stage.add(laptop);
    return { screenOnMat, screenLight, screenGlow, powerLedMat };
  }
  const laptopScreen = playMode ? null : buildLaptop();

  const shTex = (function(){
    const c=document.createElement("canvas"); c.width=128; c.height=128;
    const g=c.getContext("2d");
    const grd=g.createRadialGradient(64,64,4,64,64,60);
    grd.addColorStop(0,"rgba(0,0,0,0.6)"); grd.addColorStop(1,"rgba(0,0,0,0)");
    g.fillStyle=grd; g.fillRect(0,0,128,128);
    return new THREE.CanvasTexture(c);
  })();
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.15), new THREE.MeshBasicMaterial({ map:shTex, transparent:true, depthWrite:false, opacity:0 }));
  blob.rotation.x = -Math.PI/2; stage.add(blob);

  const CAT_TARGET_LEN = 1.35;
  const catHolder = new THREE.Group();
  stage.add(catHolder);

  const rig = {};
  const eyelids = { value: 0 };
  let tongue;
  let tailChain = [];
  let catReady = false;

  let poseFeet;
  let skin;
  const RAD_PER_UNIT = 2*Math.PI/.64;

  const AX = { legSwing:"x", legFold:"x", tailLift:"x", tailSway:"z", earTwitch:"z", headYaw:"z", headPitch:"x" };

  function normName(n){ return (n||"").toLowerCase().replace(/[._\s]/g,""); }
  function mapBones(root){
    const bones=[];
    root.traverse(o=>{ if(o.isBone) bones.push(o); });
    const find = (...pats)=> bones.find(b=>{ const n=normName(b.name); return pats.some(p=>n.includes(p)); });
    rig.root   = find("root01");
    rig.torso  = find("torso");
    rig.spine1 = find("spine01");
    rig.spine2 = find("spine02");
    rig.neck   = find("neck");
    rig.head   = find("head0","head");
    rig.earL   = find("earl");
    rig.earR   = find("earr");
    rig.mouth  = find("mouth");
    rig.eyeL   = find("eyel");
    rig.eyeR   = find("eyer");
    rig.flUp   = find("upperfl");  rig.flLo = find("lowerfl");  rig.flFt = find("footfl");
    rig.frUp   = find("upperfr");  rig.frLo = find("lowerfr");  rig.frFt = find("footfr");
    rig.blTh   = find("thighbl");  rig.blUp = find("upperbl");  rig.blLo = find("lowerbl"); rig.blFt = find("footbl");
    rig.brTh   = find("thighbr");  rig.brUp = find("upperbr");  rig.brLo = find("lowerbr"); rig.brFt = find("footbr");
    tailChain = ["tail07","tail01","tail02","tail03","tailend"]
      .map(p=>bones.find(b=>normName(b.name).startsWith(p)))
      .filter(Boolean);
    bones.forEach(b=>{
      b.userData.restQ = b.quaternion.clone();
      b.userData.restP = b.position.clone();
      b.userData.restS = b.scale.clone();
    });
    rig.all = bones;
  }
  const _e = new THREE.Euler(), _q = new THREE.Quaternion();
  function addRot(bone, x, y, z){
    if(!bone) return;
    _q.setFromEuler(_e.set(x||0, y||0, z||0));
    bone.quaternion.multiply(_q);
  }
  function axisRot(bone, axis, ang){
    if(!bone || !ang) return;
    addRot(bone, axis==="x"?ang:0, axis==="y"?ang:0, axis==="z"?ang:0);
  }
  function resetBones(){
    if(!rig.all) return;
    for(const b of rig.all){
      b.quaternion.copy(b.userData.restQ);
      b.position.copy(b.userData.restP);
      b.scale.copy(b.userData.restS);
    }
  }

  /* --- Shader del Gato: Gris Carbón Atigrado, Hocico Blanco y Ojos Verdes --- */
  function makeCatMaterial(eyeL, eyeR, nose, earL, earR){
    const mat = new THREE.MeshStandardMaterial({ roughness:0.87 });
    mat.onBeforeCompile = (shader)=>{
      shader.uniforms.uEyeL = { value: eyeL };
      shader.uniforms.uEyeR = { value: eyeR };
      shader.uniforms.uNose = { value: nose };
      shader.uniforms.uEarL = { value: earL };
      shader.uniforms.uEarR = { value: earR };
      shader.uniforms.uEyelids = eyelids;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vBind;\nvarying vec3 vBindN;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvBind = position;\nvBindN = normal;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>
        varying vec3 vBind;
        varying vec3 vBindN;
        uniform vec3 uEyeL; uniform vec3 uEyeR; uniform vec3 uNose;
        uniform vec3 uEarL; uniform vec3 uEarR;
        uniform float uEyelids;
        float hash2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float vnoise(vec2 p){
          vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
          return mix(mix(hash2(i),hash2(i+vec2(1.,0.)),f.x), mix(hash2(i+vec2(0.,1.)),hash2(i+vec2(1.,1.)),f.x), f.y);
        }`)
        .replace("#include <map_fragment>", `#include <map_fragment>
        {
          float ny = clamp(vBind.y / 3.70, 0.0, 1.0);
          float nz = clamp((vBind.z + 3.37) / 5.77, 0.0, 1.0);
          float g1 = vnoise(vBind.zy * 6.5 + vBind.xx * 3.2);
          float g2 = vnoise(vBind.zy * 24.0 + 7.3);
          float grizzle = g1*0.52 + g2*0.48;

          // Paleta gris carbón atigrado (inspirada en la foto)
          vec3 dorsal      = vec3(0.105, 0.110, 0.118); // Gris carbón oscuro en el lomo
          vec3 ticking     = vec3(0.235, 0.242, 0.252); // Pelaje agutí gris ceniza / plateado
          vec3 ventral     = vec3(0.175, 0.182, 0.192); // Gris medio oscuro en pecho y vientre
          vec3 dark        = vec3(0.016, 0.018, 0.022); // Rayas negras atigradas
          vec3 whiteMuzzle = vec3(0.900, 0.910, 0.925); // Blanco limpio para hocico y barbilla
          vec3 pinkN       = vec3(0.380, 0.165, 0.155); // Nariz terracota / rosado oscuro
          vec3 pinkE       = vec3(0.280, 0.215, 0.230); // Interior de oreja gris rosado suave

          vec3 fur = mix(ventral, dorsal, smoothstep(0.20, 0.72, ny));
          fur = mix(fur, ticking, grizzle*0.55);
          fur = mix(fur, fur*0.58, (1.0-grizzle)*0.32);

          // Línea dorsal oscura
          float spineLine = (1.0 - smoothstep(0.06, 0.17, abs(vBind.x)))
                          * smoothstep(0.60, 0.72, ny)
                          * smoothstep(0.18, 0.30, nz) * (1.0 - smoothstep(0.80, 0.90, nz));
          float stripes = spineLine * 0.92;

          // Rayas atigradas (mackerel tabby) en torso, cola, frente y patas
          float wob = (vnoise(vec2(vBind.z*2.1, vBind.x*2.3)) - 0.5) * 1.6;
          float band = sin(vBind.z*5.8 + vBind.y*0.85 + wob);
          float torso = smoothstep(0.30,0.52,ny)
                      * smoothstep(0.16,0.28,nz)
                      * (1.0 - smoothstep(0.75,0.86,nz));
          stripes += smoothstep(0.28, 0.72, band) * torso * (0.62 + 0.65*g2);

          // Anillos negros bien definidos en la cola
          float tailM = 1.0 - smoothstep(0.13, 0.20, nz);
          stripes += smoothstep(0.10, 0.60, sin(vBind.z*6.2)) * tailM * 0.95;

          // Rayas finas en la cabeza y mejillas
          float headM = smoothstep(0.72,0.82,ny) * smoothstep(0.74,0.86,nz);
          stripes += smoothstep(0.35,0.82,sin(vBind.x*14.5)) * headM * 0.90;

          // Rayas horizontales en las patas (en la foto las patas son grises atigradas, no blancas)
          float legM = (1.0 - smoothstep(0.38,0.52,ny)) * smoothstep(0.06,0.20,ny);
          stripes += smoothstep(0.32,0.78,sin(vBind.y*8.5 + vBind.x*1.3)) * legM * 0.68;

          fur = mix(fur, dark, clamp(stripes, 0.0, 1.0) * 0.92);

          // Pecho ligeramente más claro con collares atigrados
          float chest = smoothstep(0.64,0.92,nz) * (1.0 - smoothstep(0.30,0.54,ny));
          fur = mix(fur, ticking * 1.08, clamp(chest * 0.35, 0.0, 1.0));

          // Hocico, bigotera y barbilla blancos (como en la foto)
          float dMuzzle = length((vBind - (uNose + vec3(0.0, -0.07, -0.04))) * vec3(1.15, 1.35, 0.95));
          float muzzleSpot = (1.0 - smoothstep(0.16, 0.34, dMuzzle)) * smoothstep(uNose.z - 0.28, uNose.z + 0.15, vBind.z);
          float muzzleZone = smoothstep(0.87,0.96,nz) * smoothstep(0.44,0.55,ny) * (1.0 - smoothstep(0.68,0.76,ny));
          float whiteMask = clamp(max(muzzleSpot, muzzleZone * 0.92), 0.0, 1.0);
          fur = mix(fur, whiteMuzzle, whiteMask * 0.95);

          // Punta de la cola negra
          float tip = 1.0 - smoothstep(-3.34, -2.92, vBind.z);
          fur = mix(fur, dark, tip*0.95);

          // Orejas
          float dEar = min(length(vBind - uEarL), length(vBind - uEarR));
          float earFront = smoothstep(0.10, 0.50, vBindN.z);
          fur = mix(fur, pinkE, (1.0 - smoothstep(0.26, 0.40, dEar)) * earFront * 0.75);
          fur = mix(fur, dark, smoothstep(0.30,0.42,dEar)*(1.0-smoothstep(0.48,0.60,dEar))*0.45);

          // Nariz con borde oscuro
          float dN = length(vBind.xy - uNose.xy);
          float frontN = smoothstep(uNose.z - 0.15, uNose.z + 0.25, vBind.z);
          fur = mix(fur, dark, smoothstep(0.075, 0.105, dN) * (1.0 - smoothstep(0.105, 0.135, dN)) * frontN * 0.75);
          fur = mix(fur, pinkN, (1.0 - smoothstep(0.055, 0.098, dN)) * frontN);

          // Ojos verde claro luminoso con delineado negro y pupila vertical felina
          float dL = length(vBind.xy - uEyeL.xy);
          float dR = length(vBind.xy - uEyeR.xy);
          float dE = min(dL, dR);
          vec2 eyeLocal = (dL < dR) ? (vBind.xy - uEyeL.xy) : (vBind.xy - uEyeR.xy);
          float frontE = smoothstep(uEyeL.z - 0.15, uEyeL.z + 0.25, vBind.z);

          // The upper lid sweeps down to the lower lid and leaves a curved crease.
          float across = clamp(eyeLocal.x / 0.17, -1.0, 1.0);
          float arch = sqrt(max(0.0, 1.0 - across * across));
          float lower = -0.096 * arch + 0.014 * across * across;
          float upper = mix(0.143 * arch, lower - 0.016, uEyelids);
          float aperture = smoothstep(lower - 0.012, lower + 0.008, eyeLocal.y)
                         * (1.0 - smoothstep(upper - 0.008, upper + 0.012, eyeLocal.y));
          float eyeEdge = (1.0 - smoothstep(0.157, 0.183, abs(eyeLocal.x))) * frontE;
          float crease = (1.0 - smoothstep(0.007, 0.026, abs(eyeLocal.y - max(lower, upper)))) * eyeEdge;

          // Iris verde salvia / esmeralda claro (como en la foto)
          vec3 irisOuter = vec3(0.150, 0.310, 0.135);
          vec3 irisInner = vec3(0.440, 0.650, 0.330);
          vec3 iris = mix(irisOuter, irisInner, 1.0 - smoothstep(0.032, 0.135, dE));
          // Anillo limbal oscuro exterior
          iris = mix(iris, vec3(0.015, 0.030, 0.015), smoothstep(0.112, 0.138, dE));
          // Pupila vertical felina
          float slit = length(vec2(eyeLocal.x * 2.35, eyeLocal.y * 0.92));
          iris = mix(vec3(0.004, 0.006, 0.005), iris, smoothstep(0.048, 0.074, slit));
          // Brillo especular del ojo
          float hl = min(length(vBind.xy - (uEyeL.xy + vec2(-0.042, 0.048))),
                         length(vBind.xy - (uEyeR.xy + vec2(-0.042, 0.048))));
          iris = mix(vec3(0.95, 0.97, 0.99), iris, smoothstep(0.018, 0.040, hl));

          fur = mix(fur, iris, aperture * eyeEdge);
          fur = mix(fur, dark, crease * 0.86);
          diffuseColor.rgb = fur;
        }`);
    };
    return mat;
  }

  function measureSkinned(root){
    let sk=null; root.traverse(o=>{ if(o.isSkinnedMesh && !sk) sk=o; });
    if(!sk) return null;
    root.updateMatrixWorld(true);
    const pos=sk.geometry.attributes.position, v=new THREE.Vector3();
    const box=new THREE.Box3(); box.makeEmpty();
    const step=Math.max(1, Math.floor(pos.count/1200));
    for(let i=0;i<pos.count;i+=step){
      v.fromBufferAttribute(pos,i);
      sk.applyBoneTransform(i,v);
      v.applyMatrix4(sk.matrixWorld);
      box.expandByPoint(v);
    }
    return box;
  }

  function setNeutralPose(mesh){
    // The exported node transforms are the first frame of the run clip.
    // Rebuild the standing pose from the bind matrices in the model's scale.
    const {bones, boneInverses} = mesh.skeleton;
    const rootBone = bones.find(bone=>normName(bone.name)==="root01");
    if(!rootBone) return;
    const scale = new THREE.Vector3();
    rootBone.matrixWorld.decompose(new THREE.Vector3(),new THREE.Quaternion(),scale);
    const modelScale = new THREE.Matrix4().makeScale(scale.x,scale.y,scale.z);
    const bindWorld = new Map();
    for(const [i,bone] of bones.entries()){
      if(bone === rootBone || !bones.includes(bone.parent)) continue;
      bindWorld.set(bone,boneInverses[i].clone().invert().premultiply(modelScale));
    }
    for(const [bone,world] of bindWorld){
      const parent = bindWorld.get(bone.parent) ?? bone.parent.matrixWorld;
      parent.clone().invert().multiply(world).decompose(bone.position,bone.quaternion,bone.scale);
    }
  }

  function onModelReady(gltf){
    if(disposed){
      disposeMeshes(gltf.scene);
      return;
    }
    const model = gltf.scene;
    model.updateMatrixWorld(true);
    let sk = null;
    model.traverse(o=>{ if(o.isSkinnedMesh && !sk) sk = o; });
    if(sk) setNeutralPose(sk);
    mapBones(model);
    const bindOf = (bone, fx, fy, fz)=>{
      const p = new THREE.Vector3(fx, fy, fz);
      if(bone && sk && sk.skeleton){
        const i = sk.skeleton.bones.indexOf(bone);
        if(i >= 0){
          const m = new THREE.Matrix4().copy(sk.skeleton.boneInverses[i]).invert();
          p.setFromMatrixPosition(m);
        }
      }
      return p;
    };
    const eyeL = bindOf(rig.eyeL,  0.38, 2.72, 1.85);
    const eyeR = bindOf(rig.eyeR, -0.38, 2.72, 1.85);
    const nose = bindOf(rig.mouth, 0.0, 2.35, 1.88);
    nose.y += 0.06;
    const earL = bindOf(rig.earL,  0.55, 3.35, 1.10);
    const earR = bindOf(rig.earR, -0.55, 3.35, 1.10);
    const catMat = makeCatMaterial(eyeL, eyeR, nose, earL, earR);
    const originalMaterials = new Set();
    model.traverse(o=>{
      if(o.isMesh){
        o.castShadow = !playMode;
        o.frustumCulled = false;
        originalMaterials.add(o.material);
        o.material = catMat;
      }
    });
    originalMaterials.forEach(disposeMaterial);
    if(playMode && rig.head && sk){
      tongue = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshStandardMaterial({color:0xd16b86, roughness:.65}));
      const headInverse = sk.skeleton.boneInverses[sk.skeleton.bones.indexOf(rig.head)];
      tongue.position.copy(nose).add(new THREE.Vector3(0,-.20,.18)).applyMatrix4(headInverse);
      tongue.rotation.x = -.4;
      tongue.visible = false;
    }
    const box = measureSkinned(model);
    if(tongue) rig.head.add(tongue);
    const align = new THREE.Group();
    let s = 1;
    if(box){
      const size=new THREE.Vector3(); box.getSize(size);
      const len = Math.max(size.x, size.z) || 1;
      s = CAT_TARGET_LEN / len;
      align.position.set(-(box.min.x+box.max.x)/2, -box.min.y, -(box.min.z+box.max.z)/2);
    }
    align.add(model);
    const inner = new THREE.Group();
    inner.rotation.y = Math.PI / 2;
    inner.scale.setScalar(s);
    inner.add(align);
    catHolder.add(inner);
    poseFeet = createCatGait(stage,catHolder,rig);
    skin = sk;
    catReady = true;
    blob.material.opacity = 0.5;
    if(motion.matches && canRender()) draw(0);
  }

  const LAPTOP_TOP = 0.182;
  const LYING_Y      = LAPTOP_TOP - .167;
  const LAP_STAND_Y  = LAPTOP_TOP;
  const DESK_STAND_Y = 0.0;
  const YAW_IDLE=-.69, YAW_LEFT=-Math.PI, YAW_RIGHT=0;
  const REST_Z = .09;

  const randomRestDuration = () => 6.5 + Math.random() * 3;
  const SETTLE_TO_LIE_DUR = 1.9;
  const STATES = {
    LYING:    {dur:randomRestDuration()},
    STAND:    {dur:1.25},
    JUMP_DOWN:{dur:1.28},
    WALK_OFF: {dur:.8},
    AWAY:     {dur:.55},
    WALK_BACK:{dur:.8},
    JUMP_UP:  {dur:1.68}
  };
  const ORDER = ["LYING","STAND","JUMP_DOWN","WALK_OFF","AWAY","WALK_BACK","JUMP_UP"];
  let stateIdx=0, stateName="LYING", t=0;
  let exitSide = 1;
  let from={x:0,y:LYING_Y,z:REST_Z,yaw:YAW_IDLE,pose:0};
  let to=Object.assign({},from);
  const state={...from};
  const smoothPos = { ...from, roll:0 };

  const clamp01=(u)=>Math.min(1,Math.max(0,u));
  const smoothstep=(a,b,v)=>{
    const u=clamp01((v-a)/(b-a));
    return u*u*(3-2*u);
  };
  const smoother=(u)=>{
    u=clamp01(u);
    return u*u*u*(u*(u*6-15)+10);
  };
  const ease=smoother;
  function walkEase(progress){
    const ramp = .22;
    if(progress < ramp) return progress*progress/(2*ramp*(1-ramp));
    if(progress > 1-ramp) return 1-(1-progress)**2/(2*ramp*(1-ramp));
    return (progress-ramp/2)/(1-ramp);
  }

  function dampValue(cur, target, lambda, dt){
    return cur + (target - cur) * (1 - Math.exp(-lambda * dt));
  }
  function angleDelta(fromAngle, toAngle){
    return Math.atan2(Math.sin(toAngle-fromAngle), Math.cos(toAngle-fromAngle));
  }
  function dampAngle(cur, target, lambda, dt){
    return cur + angleDelta(cur,target) * (1 - Math.exp(-lambda * dt));
  }

  const JUMP_DOWN_X = 1.54;
  const JUMP_UP_X = 1.79;

  function enter(name){
    stateName=name; t=0; from=Object.assign({},state);
    const outboundYaw = exitSide>0 ? YAW_RIGHT : YAW_LEFT;
    const inboundYaw = exitSide>0 ? YAW_LEFT : YAW_RIGHT;
    const takeoffYaw = Math.atan2(REST_Z-deskLaneZ,exitSide*JUMP_DOWN_X);
    if(name==="LYING") STATES.LYING.dur = randomRestDuration();
    if(name==="WALK_BACK"){
      Object.assign(state, {
        x:exits[exitSide], y:DESK_STAND_Y, z:deskLaneZ, yaw:inboundYaw, pose:1
      });
      smoothPos.x = state.x;
      smoothPos.y = state.y;
      smoothPos.z = state.z;
      smoothPos.yaw = state.yaw;
      previousPosition.set(state.x,state.z);
      from=Object.assign({},state);
    }
    switch(name){
      case "LYING":     to={x:0, y:LYING_Y,     z:REST_Z, yaw:YAW_IDLE, pose:0}; break;
      case "STAND":     to={x:0, y:LAP_STAND_Y, z:REST_Z, yaw:takeoffYaw, pose:1}; break;
      case "JUMP_DOWN": to={x:exitSide*JUMP_DOWN_X, y:DESK_STAND_Y, z:deskLaneZ, yaw:outboundYaw, pose:1}; break;
      case "WALK_OFF":  to={x:exits[exitSide], y:DESK_STAND_Y, z:deskLaneZ, yaw:outboundYaw, pose:1}; break;
      case "AWAY":      to={...from}; break;
      case "WALK_BACK": to={x:exitSide*JUMP_UP_X, y:DESK_STAND_Y, z:deskLaneZ, yaw:inboundYaw, pose:1}; break;
      case "JUMP_UP":   to={x:-exitSide*.08, y:LAP_STAND_Y, z:REST_Z, yaw:exitSide>0 ? -2.35 : -.26, pose:1}; break;
    }
    if(name==="WALK_OFF" || name==="WALK_BACK"){
      const speed = name==="WALK_OFF" ? 1.55 : 1.68;
      STATES[name].dur = Math.max(.8,Math.abs(to.x-from.x)/speed);
    }
  }
  function advance(){
    stateIdx = (stateIdx+1)%ORDER.length;
    if(stateIdx===0) exitSide = -exitSide;
    enter(ORDER[stateIdx]);
  }

  let walkPhase=0, walkDistance=0, gaitBlend=0;
  const previousPosition=new THREE.Vector2(0,REST_Z);
  let nextFlick=1.3, flickActive=false, flickT=0; const flickDur=1.35; let flickDir=1;
  let nextEar=3.0, earActive=false, earT=0; const earDur=0.38; let earWhich=0;
  let nextBlink=1.4, blinkT=1;
  const blinkDur = 0.21;
  let elapsed = 0;
  let screenPower = 0;
  enter("LYING");

  // Iluminación de pantalla atenuada y suave al prenderse
  function updateScreenPower(dt, force=false){
    const target = (stateName==="LYING" && state.pose < 0.3 && Math.abs(state.x) < 0.8) ? 0 : 1;
    const speed = target > screenPower ? 2.6 : 2.2;
    const k = force ? 1 : 1 - Math.exp(-dt * speed);
    screenPower += (target - screenPower) * k;
    const {screenOnMat, screenLight, screenGlow, powerLedMat} = laptopScreen;
    screenOnMat.opacity = screenPower * 0.96;
    screenOnMat.emissiveIntensity = screenPower * 0.26;
    screenLight.intensity = screenPower * 0.22;
    screenGlow.material.opacity = screenPower * 0.025;
    powerLedMat.color.setHex(screenPower > 0.25 ? 0x6b9bc3 : 0x1b222c);
  }

  const ZERO_JUMP = {crouch:0, push:0, air:0, brace:0, land:0, pitch:0};
  const smoothJump = {...ZERO_JUMP};

  function poseSkeleton(now, dt, lie, walk, resting, jump, play){
    if(!catReady) return;
    resetBones();
    gaitBlend = dampValue(gaitBlend,walk,9,dt);
    const L = lie;

    const rawJ = jump || ZERO_JUMP;
    const jK = 1 - Math.exp(-dt * 28);
    smoothJump.crouch += (rawJ.crouch - smoothJump.crouch) * jK;
    smoothJump.push   += (rawJ.push - smoothJump.push) * jK;
    smoothJump.air    += (rawJ.air    - smoothJump.air)    * jK;
    smoothJump.brace  += (rawJ.brace  - smoothJump.brace)  * jK;
    smoothJump.land   += (rawJ.land   - smoothJump.land)   * jK;
    smoothJump.pitch  += (rawJ.pitch  - smoothJump.pitch)  * jK;
    const J = smoothJump;

    const jumpTotal = Math.min(1, J.crouch + J.push + J.air + J.brace + J.land);
    const lieRear  = Math.min(1, L*1.45);
    const lieFront = Math.max(0, (L-0.28)/0.72);
    const uSt = Math.min(t/STATES.STAND.dur, 1);
    const stretch = stateName==="STAND" ? Math.sin(uSt*Math.PI) * smoother(Math.sin(uSt*Math.PI)) : 0;
    let settle = 0;
    if(!playMode && stateName==="LYING" && t < SETTLE_TO_LIE_DUR + 1.2){
      const st = Math.max(0, t - SETTLE_TO_LIE_DUR*0.45);
      settle = Math.sin(st*5.2) * Math.exp(-st*2.4) * 0.024;
    }
    if(rig.torso){
      const depth = .006 + L*.008;
      const breathWave = Math.sin(now*1.45)*.75 + Math.sin(now*.72)*.25;
      rig.torso.scale.multiplyScalar(1 + breathWave*depth);
      addRot(rig.torso, .15*L, 0, settle);
    }
    if(gaitBlend>0.001){
      axisRot(rig.spine1, AX.tailSway, Math.sin(walkPhase)*0.032*gaitBlend);
      axisRot(rig.spine2, AX.headPitch, Math.sin(walkPhase*2.0)*0.022*gaitBlend);
    }
    axisRot(rig.spine1, AX.headPitch, .18*L - .28*stretch - .14*J.crouch + .10*J.air + .09*J.land);
    axisRot(rig.spine2, AX.headPitch, -0.06*L + 0.15*stretch + 0.08*J.crouch - 0.08*J.air - 0.07*J.land);
    const microY = Math.sin(now*1.9)*0.014 + Math.sin(now*4.3)*0.006;
    const microP = Math.sin(now*2.4)*0.009;
    const lookY = Math.sin(now*.42)*.035*L + Math.sin(walkPhase*.5)*.035*gaitBlend;
    const lookP = Math.sin(now*.75)*.024*L + Math.sin(walkPhase*2)*.017*gaitBlend;
    axisRot(rig.neck, AX.headPitch, lookP*.5 + L*.67 + .22*stretch - .15*J.air);
    axisRot(rig.head, AX.headPitch, lookP*.5 + microP + L*.20 - .12*stretch - .09*J.crouch);
    axisRot(rig.head, AX.headYaw, lookY + microY + .12*L);

    if(resting && !earActive && now>nextEar){ earActive=true; earT=0; earWhich=Math.random()<0.5?0:1; }
    if(earActive){
      earT+=dt;
      if(earT>=earDur){
        earActive=false;
        nextEar=now+2.8+Math.random()*3.5;
      }
    }
    if(earActive){
      const p=earT/earDur, tw=Math.sin(p*Math.PI)**2*(.29-.13*L);
      axisRot(earWhich===0?rig.earL:rig.earR, AX.earTwitch, earWhich===0?tw:-tw);
    }
    if(J.air > 0.001){
      axisRot(rig.earL, AX.earTwitch,  0.26*J.air);
      axisRot(rig.earR, AX.earTwitch, -0.26*J.air);
    }
    if(now > nextBlink){
      blinkT = 0;
      nextBlink = now + 2.5 + Math.random()*3.5;
    }
    blinkT += dt;
    const blink = smoothstep(0, .075, blinkT) * (1 - smoothstep(.09, blinkDur, blinkT));
    const asleep = !playMode && stateName==="LYING" ? (motion.matches ? 1 : smoothstep(.25, 1.8, t) * (1 - smoothstep(STATES.LYING.dur-.7, STATES.LYING.dur, t))) : 0;
    eyelids.value = Math.max(blink, asleep * .98, play?.lick * .66 || 0);
    const standW = Math.max(0, (1-L)*(1-gaitBlend) - jumpTotal);
    if(standW > 0.001){
      const bF = 0.06*standW, bR = 0.08*standW;
      axisRot(rig.flUp, AX.legFold,  bF); axisRot(rig.frUp, AX.legFold,  bF);
      axisRot(rig.flLo, AX.legFold, -bF*1.2); axisRot(rig.frLo, AX.legFold, -bF*1.2);
      axisRot(rig.flFt, AX.legFold,  bF*0.5); axisRot(rig.frFt, AX.legFold,  bF*0.5);
      axisRot(rig.blTh, AX.legFold,  bR); axisRot(rig.brTh, AX.legFold,  bR);
      axisRot(rig.blLo, AX.legFold, -bR*1.1); axisRot(rig.brLo, AX.legFold, -bR*1.1);
      axisRot(rig.blFt, AX.legFold,  bR*0.5); axisRot(rig.brFt, AX.legFold,  bR*0.5);
      axisRot(rig.torso, "z", Math.sin(now*0.55)*0.018*standW);
      axisRot(rig.neck, AX.headYaw, Math.sin(now*0.34)*0.09*standW);
    }
    const lf = lieFront, lr = lieRear;
    axisRot(rig.flUp, AX.legFold, -1.50*lf - .36*stretch);
    axisRot(rig.flLo, AX.legFold, .14*lf + .15*stretch);
    axisRot(rig.flFt, AX.legFold, -.25*lf);
    axisRot(rig.flUp, "z",  .23*lf);
    axisRot(rig.frUp, AX.legFold, -1.47*lf - .29*stretch);
    axisRot(rig.frLo, AX.legFold, -1.28*lf + .15*stretch);
    axisRot(rig.frFt, AX.legFold, -.24*lf);
    axisRot(rig.frUp, "z", -.06*lf);
    axisRot(rig.blTh, AX.legFold, -.15*lr);
    axisRot(rig.blUp, AX.legFold, -1.2*lr);
    axisRot(rig.blLo, AX.legFold, -1.45*lr);
    axisRot(rig.blFt, AX.legFold,  0.48*lr);
    axisRot(rig.blTh, "z",  0.28*lr);
    axisRot(rig.brTh, AX.legFold, -.15*lr);
    axisRot(rig.brUp, AX.legFold, -1.2*lr);
    axisRot(rig.brLo, AX.legFold, -1.45*lr);
    axisRot(rig.brFt, AX.legFold,  0.48*lr);
    axisRot(rig.brTh, "z", -0.28*lr);
    if(jumpTotal > 0.001){
      const c=J.crouch, p=J.push, a=J.air, b=J.brace, ld=J.land;
      const frontUp = .29*c - .83*p + .20*a - .91*b + .12*ld;
      const frontLo = -.68*c - .20*p - .94*a - .20*b - .35*ld;
      axisRot(rig.flUp, AX.legFold, frontUp - .12*b); axisRot(rig.frUp, AX.legFold, frontUp + .09*b);
      axisRot(rig.flLo, AX.legFold, frontLo); axisRot(rig.frLo, AX.legFold, frontLo);
      axisRot(rig.flFt, AX.legFold, -0.12*a + 0.20*b);
      axisRot(rig.frFt, AX.legFold, -0.12*a + 0.20*b);
      const rearTh = .58*c + .68*p - .52*a + .40*ld;
      const rearLo = -.78*c + .28*p - .77*a - .62*ld;
      axisRot(rig.blUp,"x",.55*a - .36*p);
      axisRot(rig.brUp,"x",.62*a - .33*p);
      axisRot(rig.blTh, AX.legFold, rearTh); axisRot(rig.brTh, AX.legFold, rearTh);
      axisRot(rig.blLo, AX.legFold, rearLo); axisRot(rig.brLo, AX.legFold, rearLo);
      axisRot(rig.blFt, AX.legFold, 0.22*c + 0.28*a - 0.16*ld);
      axisRot(rig.brFt, AX.legFold, 0.22*c + 0.28*a - 0.16*ld);
    }
    if(play) posePlay(play);
    if(resting && !flickActive && now > nextFlick){
      flickActive = true; flickT = 0; flickDir = Math.random()<.5 ? 1 : -1;
    }
    if(flickActive && (flickT += dt) >= flickDur){
      flickActive = false;
      nextFlick = now + 2.2 + Math.random()*3.2;
    }
    const tailRest = (1 - gaitBlend) * (1 - jumpTotal);
    tailChain.forEach((seg,i)=>{
      const tip = i / Math.max(1, tailChain.length-1);
      const phase = flickT / flickDur - tip*.22;
      const flick = flickActive ? flickDir * Math.sin(phase*2*Math.PI) * Math.sin(Math.PI*clamp01(phase)) : 0;
      const idle = Math.sin(now*1.36-tip*2.4)*(.06+tip*.10) + flick*(.09+tip*.28);
      const walk = Math.sin(walkPhase*.45-tip*2.4)*(.042+tip*.065);
      axisRot(seg, AX.tailSway, (L*(.25+tip*.17) + idle)*tailRest + walk*gaitBlend + .11*tip*J.brace);
      axisRot(seg, AX.tailLift, -(.21-.15*tip)*L - (.26-.13*tip)*J.push - (.16+.11*tip)*J.air + .11*J.land
        + .08*(1-tip)*gaitBlend + (Math.sin(now*1.12-tip*1.8)*(.035+L*.035) + Math.abs(flick)*(.03+L*.09))*tailRest);
    });
  }

  const skinToStage = new THREE.Matrix4();
  const surfacePoint = new THREE.Vector3();
  function keepAboveSurface(laptop){
    if(!skin) return;
    catHolder.updateMatrixWorld(true);
    skinToStage.copy(stage.matrixWorld).invert().multiply(skin.matrixWorld);
    const positions = skin.geometry.attributes.position;
    let lift = 0;
    for(let i=0;i<positions.count;i+=laptop ? 1 : 3){
      surfacePoint.fromBufferAttribute(positions,i);
      skin.applyBoneTransform(i,surfacePoint).applyMatrix4(skinToStage);
      const overKeyboard = laptop && Math.abs(surfacePoint.x)<1.09 && surfacePoint.z>-.70 && surfacePoint.z<.747;
      lift = Math.max(lift,(overKeyboard ? LAPTOP_TOP : .002)-surfacePoint.y);
    }
    catHolder.position.y += lift;
  }

  const pulse = (start, peak, end, value) => smoothstep(start,peak,value) * (1-smoothstep(peak,end,value));
  function jumpMotion(u, up){
    const takeoff = up ? .46 : .43;
    const touchdown = up ? .71 : .75;
    const flight = clamp01((u-takeoff)/(touchdown-takeoff));
    const travel = walkEase(flight);
    const crouch = pulse(.08,takeoff-.10,takeoff,u);
    const push = pulse(takeoff-.085,takeoff,takeoff+.09,u);
    const land = pulse(touchdown-.015,touchdown+.061,touchdown+.24,u);
    const yaw = Math.atan2(from.z-to.z,to.x-from.x);
    state.yaw = from.yaw + angleDelta(from.yaw,yaw)*smoothstep(0,takeoff-.09,u)
      + angleDelta(yaw,to.yaw)*smoothstep(up ? takeoff+.04 : touchdown-.12,1,u);
    state.x = THREE.MathUtils.lerp(from.x,to.x,travel);
    state.z = THREE.MathUtils.lerp(from.z,to.z,travel);
    state.y = THREE.MathUtils.lerp(from.y,to.y,flight) + (up ? .42 : .30)*4*flight*(1-flight)
      - .125*crouch - .072*land;
    state.pose = 1;
    return {
      crouch, push, land,
      air: pulse(takeoff,takeoff+(touchdown-takeoff)*.45,touchdown,u),
      brace: pulse(touchdown-.12,touchdown-.025,touchdown+.065,u),
      pitch: .34*push + .23*pulse(0,.25,.59,flight) - .27*smoothstep(.43,.88,flight)*(1-smoothstep(touchdown,touchdown+.14,u)),
      ground: u<takeoff ? from.y : to.y,
      front: Math.max(1-smoothstep(takeoff-.10,takeoff-.025,u),smoothstep(touchdown-.085,touchdown-.002,u)),
      rear: Math.max(1-smoothstep(takeoff-.045,takeoff+.015,u),smoothstep(touchdown-.051,touchdown+.006,u)),
      rearLift: .105*smoothstep(touchdown-.093,touchdown-.012,u)*(1-smoothstep(touchdown+.018,touchdown+.105,u))
    };
  }

  function updateCat(dt){
    const now = elapsed; t += dt;
    const cfg = STATES[stateName];
    const u = Math.min(t/cfg.dur, 1);
    const motionU = stateName==="LYING" ? Math.min(t/SETTLE_TO_LIE_DUR, 1) : u;
    const e = ease(motionU);
    const walking = stateName==="WALK_OFF" || stateName==="WALK_BACK";
    const turningToRest = stateName==="LYING" && Math.abs(angleDelta(from.yaw,to.yaw))>.3;
    const turningToJump = stateName==="STAND" && Math.abs(angleDelta(from.yaw,to.yaw))>.5;
    const positionEase = walking ? walkEase(u) : e;
    let jump = null;

    if(stateName==="JUMP_DOWN" || stateName==="JUMP_UP"){
      jump = jumpMotion(u,stateName==="JUMP_UP");
    } else {
      state.x=from.x+(to.x-from.x)*positionEase;
      const settle = turningToRest ? smoother(smoothstep(.36,1,motionU)) : e;
      state.y=from.y+(to.y-from.y)*settle;
      state.z=from.z+(to.z-from.z)*positionEase;
      const turn = turningToRest ? smoother(smoothstep(0,.61,motionU))
        : turningToJump ? smoother(smoothstep(.25,1,motionU)) : e;
      state.yaw=from.yaw+angleDelta(from.yaw,to.yaw)*turn;
      state.pose=from.pose+(to.pose-from.pose)*settle;
    }

    const lie=1-state.pose;
    const resting=(stateName==="LYING"||stateName==="STAND");

    // Amortiguamiento continuo de la posición y rotación del contenedor
    smoothPos.x = jump ? state.x : dampValue(smoothPos.x, state.x, 22, dt);
    smoothPos.y = state.y;
    smoothPos.z = state.z;
    const previousYaw = smoothPos.yaw;
    smoothPos.yaw = dampAngle(previousYaw, state.yaw, 19, dt);

    const moved = Math.hypot(smoothPos.x-previousPosition.x,smoothPos.z-previousPosition.y);
    previousPosition.set(smoothPos.x,smoothPos.z);
    const turning = (turningToRest || turningToJump) && lie<.40;
    const stepDistance = walking ? moved : turning ? Math.abs(angleDelta(previousYaw,smoothPos.yaw))*.33 : 0;
    walkDistance += stepDistance;
    walkPhase = walkDistance*RAD_PER_UNIT;
    const walkAmount = dt ? smoothstep(.04,.60,stepDistance/dt) : gaitBlend;
    const walkLean = Math.sin(walkPhase)*.036*gaitBlend;
    const bob = (.012*Math.sin(walkPhase*2) - .065)*gaitBlend;
    smoothPos.roll = dampValue(smoothPos.roll, walkLean, 12, dt);

    catHolder.position.set(smoothPos.x, smoothPos.y+bob, smoothPos.z);

    const onLaptop=(Math.abs(smoothPos.x)<1.1 && smoothPos.z<0.45);
    blob.position.set(smoothPos.x,(onLaptop?LAPTOP_TOP:0.0)+0.012,smoothPos.z);
    const near=Math.min(1,Math.max(0.22,1-Math.abs(smoothPos.x)/10));
    const airGap = Math.max(0, smoothPos.y - (onLaptop?LAPTOP_TOP:0));
    if(catReady){ blob.material.opacity=0.55*near*Math.max(0.25, 1-airGap*2.2); }
    blob.scale.setScalar((0.9+near*0.3)*(1+airGap*0.5));

    updateScreenPower(dt);
    poseSkeleton(now, dt, lie, walkAmount, resting, jump);
    catHolder.rotation.set(.125*lie+smoothPos.roll, smoothPos.yaw, smoothJump.pitch, "YXZ");
    const ground = walking || stateName==="AWAY" ? DESK_STAND_Y : LAPTOP_TOP;
    poseFeet({distance:walkDistance,ground:jump?.ground ?? ground,walk:gaitBlend*(turning ? .42 : 1),
      front:jump?.front ?? 1-smoothstep(.13,.68,lie),rear:jump?.rear ?? 1-smoothstep(.04,.46,lie),rearLift:jump?.rearLift});
    if(Math.abs(smoothPos.x)<2.05) keepAboveSurface(true);

    if(u>=1) advance();
  }

  const YARN_RADIUS = .16;
  function buildYarn(){
    const prop = new THREE.Group();
    const ball = new THREE.Group();
    const core = new THREE.Mesh(new THREE.SphereGeometry(YARN_RADIUS,24,16), new THREE.MeshStandardMaterial({color:0xbc3764,roughness:.94}));
    const thread = new THREE.MeshStandardMaterial({color:0xf37fa3,roughness:.91});
    ball.add(core);
    for(let layer=0; layer<3; layer++){
      const points = [];
      const r = YARN_RADIUS + layer*.002;
      for(let step=0; step<=160; step++){
        const sweep = step/160;
        const polar = .30 + 2.54*sweep;
        const turn = sweep*Math.PI*18;
        points.push(new THREE.Vector3(r*Math.sin(polar)*Math.cos(turn), r*Math.cos(polar), r*Math.sin(polar)*Math.sin(turn)));
      }
      const winding = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),160,.006,4,false),thread);
      winding.rotation.set(layer*.84,layer*.38,layer*1.08);
      ball.add(winding);
    }
    const end = new THREE.CatmullRomCurve3([
      new THREE.Vector3(.13,.01,0),new THREE.Vector3(.2,-.10,.06),new THREE.Vector3(.34,-.145,.12),
      new THREE.Vector3(.42,-.145,.065),new THREE.Vector3(.52,-.145,.105)
    ]);
    prop.add(ball,new THREE.Mesh(new THREE.TubeGeometry(end,24,.009,5,false),thread));
    stage.add(prop);
    prop.visible = false;
    return { prop, ball };
  }

  const yarn = playMode ? buildYarn() : null;
  const pawWorld = new THREE.Vector3();
  let previousPlayX;
  let playTime = 0;

  function posePlay({sit, lift, lick, attention, roll, bat}){
    axisRot(rig.torso,"x",-.49*sit);
    axisRot(rig.spine1,"x",.16*sit);
    axisRot(rig.blTh,"x",-.8*sit); axisRot(rig.brTh,"x",-.8*sit);
    axisRot(rig.blUp,"x",1.4*sit); axisRot(rig.brUp,"x",1.4*sit);
    axisRot(rig.blLo,"x",-.2*sit); axisRot(rig.brLo,"x",-.2*sit);
    axisRot(rig.blFt,"x",.2*sit); axisRot(rig.brFt,"x",.2*sit);
    axisRot(rig.neck,"x",.24*attention + .36*lift + .08*lick - .04*sit);
    axisRot(rig.head,"x",.13*attention + .30*lift + .1*lick - .12*roll);
    axisRot(rig.head,"z",-.38*lift);
    axisRot(rig.flUp,"x",.1*sit - 1.39*lift - 1.08*bat -.62*roll);
    axisRot(rig.flUp,"z",.34*lift);
    axisRot(rig.flLo,"x",.4*sit - 1.68*lift -.32*roll -.49*bat);
    axisRot(rig.flFt,"x",.28*lift);
    axisRot(rig.frUp,"x",.1*sit -.66*roll);
    axisRot(rig.frLo,"x",.4*sit -.44*roll);
    axisRot(rig.frUp,"z",.18*roll);
    if(tongue){
      tongue.visible = lick > .22;
      tongue.scale.set(.105, .044, .13 * lick);
    }
  }

  function updatePlay(dt){
    const still = motion.matches;
    const edge = trackHalfWidth + .84;
    const playX = -Math.min(.9,trackHalfWidth*.18);
    const walkIn = (edge+playX)/.91;
    const walkOut = (edge-playX)/.96;
    const ballStart = 7.2;
    const ballArrival = ballStart + Math.max(2.35,(edge-playX)/2.4);
    const playStart = ballArrival + .35;
    const rollStart = playStart + 4.85;
    const standAt = rollStart + 4.4;
    const leaveAt = standAt + 1.55;
    const cycle = walkIn + leaveAt + walkOut + 1.2;
    if(!still) playTime = (playTime + dt) % cycle;
    const s = still ? rollStart+2.5 : playTime-walkIn;
    const arrivalProgress = walkEase(clamp01((s+walkIn)/walkIn));
    const exitProgress = walkEase(clamp01((s-leaveAt)/walkOut));
    const attention = smoothstep(ballStart-.25,ballArrival,s) * (1-smoothstep(standAt,leaveAt,s));
    const roll = smoothstep(rollStart,rollStart+1.55,s) * (1-smoothstep(standAt-.2,standAt+.9,s));
    const sit = smoothstep(.12,1.48,s) * (1-roll) * (1-smoothstep(standAt,leaveAt,s));
    const lift = smoothstep(2.08,3.04,s) * (1-smoothstep(6.0,6.65,s));
    const lick = lift * smoothstep(.21,.93,(1-Math.cos((s-3.04)*Math.PI*2.15))*.5);
    const swatPhase = ((s-playStart)/1.57)%1;
    const swatting = s>=playStart && s<rollStart-.14;
    const bat = swatting ? pulse(.06,.34,.68,swatPhase) : 0;
    const x = THREE.MathUtils.lerp(-edge,playX,arrivalProgress) + (edge-playX)*exitProgress;
    const walking = s<0 || s>leaveAt;
    const stride = !still && walking && previousPlayX !== undefined && Math.abs(x-previousPlayX)<.45 ? Math.abs(x-previousPlayX) : 0;
    walkDistance += stride;
    walkPhase = walkDistance*RAD_PER_UNIT;
    previousPlayX = x;
    const walkAmount = dt ? smoothstep(.04,.58,stride/dt) : still ? 0 : gaitBlend;
    const bob = (.011*Math.sin(walkPhase*2)-.063)*gaitBlend;
    const yaw = -.06 - .32*sit - .12*attention + .17*roll;
    catHolder.position.set(x,-.169*sit-.065*roll+bob,.02+.12*roll);
    catHolder.rotation.set(1.06*roll+.036*Math.sin(walkPhase)*gaitBlend,yaw,0,"YXZ");
    poseSkeleton(elapsed,dt,0,walkAmount,!walking,null,{sit,lift,lick,attention,roll,bat});
    poseFeet({distance:walkDistance,ground:0,walk:gaitBlend,front:1-roll,rear:(1-sit)*(1-roll),reach:Math.max(lift,bat)});
    keepAboveSurface(false);
    blob.position.set(x,.007,.035);
    blob.scale.setScalar(.79+.15*roll);
    blob.material.opacity = .62;

    const { prop, ball } = yarn;
    prop.visible = s>=ballStart;
    if(!prop.visible) return;
    const arrival = 1-(1-clamp01((s-ballStart)/(ballArrival-ballStart)))**2;
    const displacement = swatting ? pulse(.27,.63,1,swatPhase) : 0;
    let targetX = THREE.MathUtils.lerp(edge,playX+.61,arrival) + .23*displacement;
    let targetZ = .13 + .06*displacement;
    let targetY = YARN_RADIUS;
    if(rig.flFt && roll > 0){
      rig.flFt.getWorldPosition(pawWorld);
      stage.worldToLocal(pawWorld);
      targetX = THREE.MathUtils.lerp(targetX,pawWorld.x+.12,roll);
      targetY = THREE.MathUtils.lerp(targetY, Math.max(YARN_RADIUS,pawWorld.y+.07), roll);
      targetZ = THREE.MathUtils.lerp(targetZ, pawWorld.z+.09, roll);
    }
    targetX += (edge-playX)*exitProgress;
    prop.position.set(targetX,targetY,targetZ);
    ball.rotation.z = (edge-targetX)/YARN_RADIUS;
    ball.rotation.y = .32*roll;
  }

  function disposeMaterial(material){
    for(const value of Object.values(material)){
      if(value?.isTexture) value.dispose();
    }
    material.dispose();
  }

  function disposeMeshes(root){
    const geometry = new Set(), materials = new Set(), skeletons = new Set();
    root.traverse(object=>{
      if(object.geometry) geometry.add(object.geometry);
      if(object.material) materials.add(object.material);
      if(object.skeleton) skeletons.add(object.skeleton);
      if(object.isInstancedMesh) object.dispose();
    });
    geometry.forEach(item=>item.dispose());
    materials.forEach(disposeMaterial);
    skeletons.forEach(item=>item.dispose());
  }

  let frameId = 0;
  let onScreen = false;
  let lastFrame;
  const canRender = () => onScreen && !document.hidden && !disposed;

  function draw(dt){
    if(catReady){
      elapsed += dt;
      if(playMode) updatePlay(dt);
      else updateCat(dt);
    }
    renderer.render(scene,camera);
  }

  function loop(timestamp){
    frameId = 0;
    if(!canRender() || motion.matches) return;
    if(lastFrame === undefined || timestamp-lastFrame >= 1000/30-1){
      const dt = lastFrame === undefined ? 0 : Math.min((timestamp-lastFrame)/1000,.10);
      lastFrame = timestamp;
      draw(dt);
    }
    frameId = requestAnimationFrame(loop);
  }

  function syncRendering(){
    if(!canRender() || motion.matches){
      cancelAnimationFrame(frameId);
      frameId = 0;
      lastFrame = undefined;
      if(canRender()) draw(0);
    } else if(!frameId){
      lastFrame = undefined;
      frameId = requestAnimationFrame(loop);
    }
  }

  const observer = "IntersectionObserver" in window
    ? new IntersectionObserver(entries => {
      onScreen = entries[0].isIntersecting;
      syncRendering();
    }) : null;
  const resize = new ResizeObserver(()=>{
    sizeNow();
    if(canRender()) draw(0);
  });
  sizeNow();
  resize.observe(canvas);
  observer?.observe(canvas);
  onScreen = !observer;
  motion.addEventListener("change", syncRendering);
  document.addEventListener("visibilitychange", syncRendering);
  new GLTFLoader().load("/cat.glb", onModelReady, undefined, error=>{
    if(!disposed) console.warn("[cat] No se pudo cargar el modelo.",error);
  });
  syncRendering();

  return ()=>{
    disposed = true;
    cancelAnimationFrame(frameId);
    resize.disconnect();
    observer?.disconnect();
    motion.removeEventListener("change", syncRendering);
    document.removeEventListener("visibilitychange", syncRendering);
    disposeMeshes(scene);
    key.shadow.map?.dispose();
    renderer.dispose();
  };
}
