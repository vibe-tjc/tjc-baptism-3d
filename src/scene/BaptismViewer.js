import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { createLivingWaterMaterial, createWaterCutawayWall } from './waterShader.js';

export class BaptismViewer {
  constructor(container, hotspotLayer, steps, callbacks) {
    this.container = container;
    this.hotspotLayer = hotspotLayer;
    this.steps = steps;
    this.callbacks = callbacks || {};

    this.clock = new THREE.Clock();
    this.elapsed = 0;
    this.isPlaying = false;
    this.animDuration = 10.0;
    this.currentAnimTime = steps[0].animTime;
    this.targetAnimTime = steps[0].animTime;
    this.activeStepId = steps[0].id;

    this.clarityTarget = 0.0;
    this.clarityCurrent = 0.0;
    this.showFlowArrows = true;
    this.showDepthGuide = false;
    this.wireframeEnabled = false;

    this.cameraLerpActive = false;
    this.camTargetPos = new THREE.Vector3();
    this.camTargetLook = new THREE.Vector3();

    this.blenderMeshes = [];
    this.hotspotElements = [];
    this.flowArrows = [];

    this._initScene();
    this._initLighting();
    this._initAtmosphere();
    this._initFlowGuides();
    this._initDepthGuide();
    this._initHotspots();
    this._loadBlenderModel();
    this._bindEvents();
    this._animate();
  }

  _initScene() {
    this.scene = new THREE.Scene();

    // Warm sunlit sky dome gradient (serene Jordan morning atmosphere)
    const skyGeo = new THREE.SphereGeometry(65, 32, 20);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTop: { value: new THREE.Color('#c7dfeb') },
        uMid: { value: new THREE.Color('#eef4f5') },
        uBottom: { value: new THREE.Color('#e8dfd1') },
      },
      vertexShader: /* glsl */ `
        varying vec3 vPos;
        void main() {
          vPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uTop;
        uniform vec3 uMid;
        uniform vec3 uBottom;
        varying vec3 vPos;
        void main() {
          float h = normalize(vPos).y;
          vec3 col = h >= 0.0
            ? mix(uMid, uTop, pow(clamp(h, 0.0, 1.0), 0.65))
            : mix(uMid, uBottom, clamp(-h * 2.2, 0.0, 1.0));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.scene.add(new THREE.Mesh(skyGeo, skyMat));
    this.scene.fog = new THREE.Fog('#e9eff0', 18, 52);

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 140);
    const initCam = this.steps[0].camera;
    this.camera.position.set(...initCam.position);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...initCam.target);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 1.85;
    this.controls.maxDistance = 13.5;
    this.controls.maxPolarAngle = Math.PI * 0.56; // Allows slight underwater cutaway elevation
    this.controls.minPolarAngle = 0.14;
    this.controls.update();

    // Immediately yield camera auto-glide if user interacts manually
    this.controls.addEventListener('start', () => {
      this.cameraLerpActive = false;
    });
  }

  _initLighting() {
    const hemi = new THREE.HemisphereLight('#f2f9ff', '#b59e7d', 1.15);
    hemi.position.set(0, 12, 0);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fff5e0', 2.05);
    sun.position.set(5.5, 9.5, 4.2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 26;
    const d = 7.2;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);

    // Subtle aquatic bounce light under the water surface so submerged figure reads cleanly
    const aquaFill = new THREE.PointLight('#52c7db', 1.15, 9.0, 1.5);
    aquaFill.position.set(0.5, -0.35, 1.35);
    this.scene.add(aquaFill);

    // Warm rim light from behind-left
    const rim = new THREE.DirectionalLight('#d7eef7', 0.68);
    rim.position.set(-5.0, 4.5, -5.5);
    this.scene.add(rim);
  }

  _initAtmosphere() {
    // 1. Soft sunlit golden light beam descending over baptism spot (intensifies at invocation & rising)
    const beamGeo = new THREE.CylinderGeometry(0.45, 1.45, 5.2, 32, 1, true);
    const beamMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uOpacity: { value: 0.18 },
        uColor: { value: new THREE.Color('#ffe8b3') },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uOpacity;
        uniform vec3 uColor;
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float edgeFade = pow(abs(dot(vNormal, vViewDir)), 1.6);
          float vertFade = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.25, vUv.y);
          gl_FragColor = vec4(uColor, edgeFade * vertFade * uOpacity);
        }
      `,
    });
    this.lightBeam = new THREE.Mesh(beamGeo, beamMat);
    this.lightBeam.position.set(0.28, 2.3, 0.0);
    this.lightBeam.rotation.z = -0.14;
    this.scene.add(this.lightBeam);

    // 2. Underwater rising air bubbles (active during full immersion)
    const bubbleCount = 34;
    const bPos = new Float32Array(bubbleCount * 3);
    this.bubbleData = [];
    for (let i = 0; i < bubbleCount; i++) {
      const bx = 0.25 + (Math.random() - 0.5) * 0.95;
      const by = -0.95 + Math.random() * 0.9;
      const bz = 0.12 + (Math.random() - 0.5) * 0.65;
      bPos[i * 3] = bx;
      bPos[i * 3 + 1] = by;
      bPos[i * 3 + 2] = bz;
      this.bubbleData.push({ x: bx, z: bz, speed: 0.22 + Math.random() * 0.28, phase: Math.random() * Math.PI * 2 });
    }
    const bubbleGeo = new THREE.BufferGeometry();
    bubbleGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
    const bubbleMat = new THREE.PointsMaterial({
      color: '#e8fbff',
      size: 0.055,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    this.bubbles = new THREE.Points(bubbleGeo, bubbleMat);
    this.scene.add(this.bubbles);
  }

  _initFlowGuides() {
    // Animated chevron ribbons floating gently above river channel to indicate Living Water (-X -> +X)
    this.flowGroup = new THREE.Group();
    this.flowGroup.name = 'LivingWaterFlowArrows';

    const shape = new THREE.Shape();
    shape.moveTo(-0.26, -0.06);
    shape.lineTo(0.06, -0.06);
    shape.lineTo(0.06, -0.14);
    shape.lineTo(0.28, 0.0);
    shape.lineTo(0.06, 0.14);
    shape.lineTo(0.06, 0.06);
    shape.lineTo(-0.26, 0.06);
    shape.closePath();

    const arrowGeo = new THREE.ShapeGeometry(shape);
    arrowGeo.rotateX(-Math.PI / 2);

    const lanes = [-1.05, 0.05, 1.15];
    for (const laneZ of lanes) {
      for (let i = 0; i < 4; i++) {
        const mat = new THREE.MeshBasicMaterial({
          color: '#ffffff',
          transparent: true,
          opacity: 0.55,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const mesh = new THREE.Mesh(arrowGeo, mat);
        const startX = -3.8 + i * 2.1 + (laneZ * 0.45);
        mesh.position.set(startX, 0.045, laneZ);
        this.flowGroup.add(mesh);
        this.flowArrows.push({ mesh, laneZ, offset: startX });
      }
    }
    this.scene.add(this.flowGroup);
  }

  _initDepthGuide() {
    // Subtle architectural waterline & submersion depth guide visible during Step 4 (全身入水)
    this.depthGuideGroup = new THREE.Group();
    this.depthGuideGroup.visible = false;

    // Waterline reference ring around candidate
    const ringGeo = new THREE.RingGeometry(0.78, 0.815, 64);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#f7d58b',
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(0.54, 0.012, 0.14);
    this.depthGuideGroup.add(ring);

    // Vertical depth marker line from waterline (0.0) down to submerged head/back (-0.52)
    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(1.36, 0.0, 0.14),
      new THREE.Vector3(1.36, -0.58, 0.14),
    ]);
    const lineMat = new THREE.LineBasicMaterial({ color: '#f7d58b', transparent: true, opacity: 0.9 });
    this.depthGuideGroup.add(new THREE.Line(lineGeo, lineMat));

    // Tick caps at 0.0m and -0.58m
    for (const ty of [0.0, -0.58]) {
      const capGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(1.28, ty, 0.14),
        new THREE.Vector3(1.44, ty, 0.14),
      ]);
      this.depthGuideGroup.add(new THREE.Line(capGeo, lineMat));
    }

    this.scene.add(this.depthGuideGroup);
  }

  _initHotspots() {
    this.hotspotLayer.innerHTML = '';
    this.hotspotElements = this.steps.map((step) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = step.id === this.activeStepId ? 'hotspot-pin is-active' : 'hotspot-pin';
      btn.dataset.stepId = step.id;
      btn.innerHTML = `<span class="hotspot-num">${step.stepNumber ?? '↗'}</span><span class="hotspot-label">${step.shortTitle}</span>`;
      btn.addEventListener('click', () => {
        if (this.callbacks.onSelectStep) {
          this.callbacks.onSelectStep(step.id);
        }
      });
      this.hotspotLayer.appendChild(btn);
      return {
        step,
        el: btn,
        worldPos: new THREE.Vector3(...step.hotspotPos),
      };
    });
  }

  _loadBlenderModel() {
    const loader = new GLTFLoader();
    loader.load(
      './models/baptism_scene.glb?v=figures-3',
      (gltf) => {
        this.modelRoot = gltf.scene;
        this.waterMat = createLivingWaterMaterial();

        this.modelRoot.traverse((obj) => {
          if (obj.isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
            if (obj.name === 'WaterSurface') {
              obj.material = this.waterMat;
              obj.castShadow = false;
              obj.receiveShadow = false;
              obj.renderOrder = 2;
              this.waterMesh = obj;
            } else {
              this.blenderMeshes.push(obj);
            }
          }
        });

        this.scene.add(this.modelRoot);

        // Add cutaway water volume cylinder edge
        this.waterCutaway = createWaterCutawayWall();
        this.waterCutaway.renderOrder = 1;
        this.scene.add(this.waterCutaway);

        // Setup Blender keyframe animation mixer
        if (gltf.animations && gltf.animations.length > 0) {
          this.mixer = new THREE.AnimationMixer(this.modelRoot);
          // Blender exports one action per articulated pivot. Playing only
          // the first action moves the pelvis but leaves the body unposed.
          const clip = new THREE.AnimationClip('Baptism', -1,
            gltf.animations.flatMap((action) => action.tracks));
          this.animDuration = clip.duration || 10.0;
          this.action = this.mixer.clipAction(clip);
          this.action.play();
          this.action.paused = false;
          this.mixer.setTime(this.currentAnimTime);
        }

        if (this.callbacks.onLoaded) {
          this.callbacks.onLoaded({
            meshCount: this.blenderMeshes.length,
            duration: this.animDuration,
          });
        }
      },
      (xhr) => {
        if (xhr.total && this.callbacks.onProgress) {
          const pct = Math.round((xhr.loaded / xhr.total) * 100);
          this.callbacks.onProgress(pct);
        }
      },
      (err) => {
        console.error('Failed to load Blender GLB:', err);
        if (this.callbacks.onError) this.callbacks.onError(err);
      }
    );
  }

  focusStep(step, { animateCamera = true } = {}) {
    this.activeStepId = step.id;
    this.isPlaying = false;
    this.targetAnimTime = step.animTime;
    this.setUnderwaterClarity(Boolean(step.underwaterClarity));
    this.setFlowArrowsVisible(Boolean(step.showFlowArrows));
    this.showDepthGuide = Boolean(step.showDepthGuide);
    if (this.depthGuideGroup) {
      this.depthGuideGroup.visible = this.showDepthGuide;
    }

    if (animateCamera) {
      this.camTargetPos.set(...step.camera.position);
      this.camTargetLook.set(...step.camera.target);
      this.cameraLerpActive = true;
    }

    this._syncHotspotActiveState();
  }

  resetStepCamera(step) {
    this.flyTo(step.camera);
  }

  setAnimTimeImmediate(t) {
    this.isPlaying = false;
    this.currentAnimTime = THREE.MathUtils.clamp(t, 0, this.animDuration - 0.01);
    this.targetAnimTime = this.currentAnimTime;
    if (this.mixer) {
      this.mixer.setTime(this.currentAnimTime);
    }
    this._updateDepthGuideByTime();
  }

  setPlaying(play) {
    this.isPlaying = play;
    if (play && this.currentAnimTime >= this.animDuration - 0.15) {
      this.currentAnimTime = 0;
      this.targetAnimTime = 0;
    }
  }

  setUnderwaterClarity(enabled) {
    this.clarityTarget = enabled ? 1.0 : 0.0;
  }

  setFlowArrowsVisible(visible) {
    this.showFlowArrows = visible;
    if (this.flowGroup) {
      this.flowGroup.visible = visible;
    }
  }

  setWireframe(enabled) {
    this.wireframeEnabled = enabled;
    for (const mesh of this.blenderMeshes) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (m) m.wireframe = enabled;
      }
    }
  }

  _syncHotspotActiveState() {
    for (const item of this.hotspotElements) {
      item.el.classList.toggle('is-active', item.step.id === this.activeStepId);
    }
  }

  _updateDepthGuideByTime() {
    if (!this.depthGuideGroup) return;
    const isSubmergedPhase = this.currentAnimTime >= 4.8 && this.currentAnimTime <= 7.0;
    this.depthGuideGroup.visible = this.showDepthGuide || (this.isPlaying && isSubmergedPhase);
  }

  /** Screen position (CSS px) of a world point, or null when it is behind the camera. */
  projectToScreen([x, y, z]) {
    const p = new THREE.Vector3(x, y, z).project(this.camera);
    if (p.z > 1.0) return null;
    return {
      x: (p.x * 0.5 + 0.5) * this.container.clientWidth,
      y: (-p.y * 0.5 + 0.5) * this.container.clientHeight,
    };
  }

  flyTo(camera) {
    this.camTargetPos.set(...camera.position);
    this.camTargetLook.set(...camera.target);
    this.cameraLerpActive = true;
  }

  _updateHotspotPositions() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    const proj = new THREE.Vector3();

    for (const item of this.hotspotElements) {
      proj.copy(item.worldPos);
      proj.project(this.camera);
      const behind = proj.z > 1.0;
      if (behind) {
        item.el.style.opacity = '0';
        item.el.style.pointerEvents = 'none';
        continue;
      }
      const x = (proj.x * 0.5 + 0.5) * w;
      const y = (-proj.y * 0.5 + 0.5) * h;
      const inView = x > 24 && x < w - 24 && y > 68 && y < h - 90;
      item.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
      item.el.style.opacity = inView ? '1' : '0';
      item.el.style.pointerEvents = inView ? 'auto' : 'none';
    }
  }

  _bindEvents() {
    this._onResize = () => {
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };
    window.addEventListener('resize', this._onResize);
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += dt;

    // 1. Advance or smoothly scrub Blender GLB animation
    if (this.mixer) {
      if (this.isPlaying) {
        this.currentAnimTime += dt * 0.85;
        if (this.currentAnimTime >= this.animDuration) {
          this.currentAnimTime = 0;
        }
        this.targetAnimTime = this.currentAnimTime;
        this.mixer.setTime(this.currentAnimTime);
        if (this.callbacks.onTimeUpdate) {
          this.callbacks.onTimeUpdate(this.currentAnimTime, true);
        }
      } else {
        const diff = this.targetAnimTime - this.currentAnimTime;
        if (Math.abs(diff) > 0.002) {
          this.currentAnimTime += diff * Math.min(1, dt * 6.5);
          this.mixer.setTime(this.currentAnimTime);
          if (this.callbacks.onTimeUpdate) {
            this.callbacks.onTimeUpdate(this.currentAnimTime, false);
          }
        }
      }
      this._updateDepthGuideByTime();
    }

    // 2. Smooth camera preset glide
    if (this.cameraLerpActive) {
      const lerpAlpha = 1 - Math.exp(-4.8 * dt);
      this.camera.position.lerp(this.camTargetPos, lerpAlpha);
      this.controls.target.lerp(this.camTargetLook, lerpAlpha);
      if (
        this.camera.position.distanceTo(this.camTargetPos) < 0.025 &&
        this.controls.target.distanceTo(this.camTargetLook) < 0.025
      ) {
        this.cameraLerpActive = false;
      }
    }
    this.controls.update();

    // 3. Update Living Water shader uniforms (ripples intensify during immersion & rising!)
    this.clarityCurrent += (this.clarityTarget - this.clarityCurrent) * Math.min(1, dt * 5.0);
    if (this.waterMat) {
      this.waterMat.uniforms.uTime.value = this.elapsed;
      this.waterMat.uniforms.uClarity.value = this.clarityCurrent;

      const t = this.currentAnimTime;
      // Stronger ripples around 4.5s..8.8s (entering, submerged, rising)
      const immersionPulse = Math.exp(-Math.pow((t - 6.3) / 1.9, 2));
      this.waterMat.uniforms.uRippleStrength.value = 0.25 + immersionPulse * 0.95;
    }
    if (this.waterCutaway) {
      this.waterCutaway.material.opacity = THREE.MathUtils.lerp(0.32, 0.14, this.clarityCurrent);
    }

    // 4. Animate Living Water flow arrows downstream (-X -> +X)
    if (this.flowGroup && this.flowGroup.visible) {
      for (const a of this.flowArrows) {
        let x = a.mesh.position.x + dt * 0.95;
        if (x > 4.2) x = -4.2;
        const meanderZ = -(0.38 * Math.sin(x * 0.42)) + a.laneZ * 0.85;
        a.mesh.position.set(x, 0.045, meanderZ);
        // Fade smoothly near outer edges of diorama
        const edgeFade = 1.0 - THREE.MathUtils.smoothstep(Math.abs(x), 2.8, 4.2);
        a.mesh.material.opacity = 0.58 * edgeFade;
      }
    }

    // 5. Animate sunbeam & underwater bubbles
    if (this.lightBeam) {
      const t = this.currentAnimTime;
      const invokeGlow = Math.exp(-Math.pow((t - 2.0) / 1.1, 2));
      const riseGlow = Math.exp(-Math.pow((t - 8.6) / 1.8, 2));
      this.lightBeam.material.uniforms.uOpacity.value = 0.08 + 0.16 * Math.max(invokeGlow, riseGlow);
    }

    if (this.bubbles) {
      const t = this.currentAnimTime;
      const subFactor = Math.exp(-Math.pow((t - 6.0) / 1.25, 2));
      this.bubbles.material.opacity = subFactor * 0.72;
      if (subFactor > 0.03) {
        const pos = this.bubbles.geometry.attributes.position;
        for (let i = 0; i < this.bubbleData.length; i++) {
          const b = this.bubbleData[i];
          let y = pos.getY(i) + dt * b.speed;
          if (y > -0.02) y = -0.88 - Math.random() * 0.2;
          pos.setXYZ(
            i,
            b.x + Math.sin(this.elapsed * 2.4 + b.phase) * 0.03,
            y,
            b.z + Math.cos(this.elapsed * 2.1 + b.phase) * 0.03
          );
        }
        pos.needsUpdate = true;
      }
    }

    // 6. Project 3D hotspots & render
    this._updateHotspotPositions();
    if (this.callbacks.onFrame) this.callbacks.onFrame();
    this.renderer.render(this.scene, this.camera);
  }
}
