import * as THREE from 'three';

export class StudioScene {
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly renderer: THREE.WebGLRenderer;
  private readonly keyLight: THREE.DirectionalLight;
  private readonly shadowPlane: THREE.Mesh;

  // Dynamic camera state
  private camMidX = 0;
  private camDist = 4.25;
  private camYaw = 0.04; // subtle 3/4 default offset (Image 2!)
  private targetCamYaw = 0.04;
  private camPush = 0;
  private shakeAmp = 0;

  // Optional free-orbit inspection in Studio/Pause mode
  public freeOrbit = false;
  private orbitYaw = 0.05;
  private orbitPitch = 0.14;
  private orbitDist = 4.35;
  private isDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  constructor(container: HTMLElement) {
    this.scene = new THREE.Scene();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 60);
    this.camera.position.set(0, 1.32, 4.4);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    // 1. Seamless Cool-Slate Studio Cyclorama Sky/Floor Gradient Dome (no horizon seam!)
    const domeGeo = new THREE.SphereGeometry(28, 32, 24);
    const domeMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTopColor: { value: new THREE.Color(0x7c818d) },
        uMidColor: { value: new THREE.Color(0xc5c7ce) },
        uFloorColor: { value: new THREE.Color(0xb2b5bd) },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uMidColor;
        uniform vec3 uFloorColor;
        varying vec3 vWorldPos;
        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = dir.y;
          vec3 col;
          if (h >= 0.0) {
            float t = pow(clamp(h * 1.45, 0.0, 1.0), 0.72);
            col = mix(uMidColor, uTopColor, t);
          } else {
            float t = clamp(-h * 2.4, 0.0, 1.0);
            col = mix(uMidColor, uFloorColor, t);
          }
          // Subtle studio vignette falloff horizontally toward screen corners
          float radial = clamp(abs(dir.x) * 0.45, 0.0, 0.25);
          col = mix(col, uTopColor, radial * 0.55);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const cyclorama = new THREE.Mesh(domeGeo, domeMat);
    this.scene.add(cyclorama);

    // 2. Crisp Floor Shadow Catcher Plane at y = 0
    const shadowGeo = new THREE.PlaneGeometry(36, 36);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.ShadowMaterial({
      color: 0x323640,
      opacity: 0.54,
    });
    this.shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    this.shadowPlane.position.y = 0.001;
    this.shadowPlane.receiveShadow = true;
    this.scene.add(this.shadowPlane);

    // 3. Studio Three-Point Cel Lighting
    // Ambient / Hemisphere bounce keeps shadow band neutral cool-grey rather than pure black
    const hemi = new THREE.HemisphereLight(0xd9dce2, 0x878b96, 0.72);
    this.scene.add(hemi);

    // Key Directional Light (upper front-left, throwing crisp silhouettes backward-right!)
    this.keyLight = new THREE.DirectionalLight(0xf6f7fa, 1.82);
    this.keyLight.position.set(-3.4, 5.8, 4.1);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 0.5;
    this.keyLight.shadow.camera.far = 16;
    this.keyLight.shadow.camera.left = -4.2;
    this.keyLight.shadow.camera.right = 4.2;
    this.keyLight.shadow.camera.top = 3.6;
    this.keyLight.shadow.camera.bottom = -2.2;
    this.keyLight.shadow.bias = -0.0004;
    this.keyLight.shadow.normalBias = 0.018;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    // Subtle cool rim/fill light from rear-right to separate dark silhouettes cleanly
    const rimLight = new THREE.DirectionalLight(0xd4d9e6, 0.42);
    rimLight.position.set(3.2, 2.8, -3.5);
    this.scene.add(rimLight);

    this.bindPointerControls();
  }

  private bindPointerControls() {
    const dom = this.renderer.domElement;

    const onDown = (e: PointerEvent) => {
      if (!this.freeOrbit) return;
      this.isDragging = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      if (!this.isDragging || !this.freeOrbit) return;
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.orbitYaw -= dx * 0.007;
      this.orbitPitch = THREE.MathUtils.clamp(this.orbitPitch + dy * 0.005, -0.15, 0.72);
    };
    const onUp = () => {
      this.isDragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      if (!this.freeOrbit) return;
      this.orbitDist = THREE.MathUtils.clamp(this.orbitDist + e.deltaY * 0.003, 2.5, 7.5);
    };

    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    dom.addEventListener('wheel', onWheel, { passive: true });
  }

  public triggerImpactFeedback(shake: number, swing: number, push: number) {
    this.shakeAmp = Math.max(this.shakeAmp, shake);
    this.targetCamYaw = THREE.MathUtils.clamp(swing, -0.34, 0.34);
    this.camPush = Math.max(this.camPush, push);
  }

  public resetCameraAngle() {
    this.targetCamYaw = 0.04;
    this.camPush = 0;
    this.shakeAmp = 0;
  }

  public resize(width: number, height: number) {
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  public update(p1X: number, p2X: number, dt: number) {
    const midX = (p1X + p2X) * 0.5;
    const sep = Math.abs(p2X - p1X);

    // Follow midpoint smoothly
    this.camMidX = THREE.MathUtils.lerp(this.camMidX, midX, Math.min(1, dt * 8));

    // Keep tight directional shadow frustum centered on fighters
    this.keyLight.position.set(this.camMidX - 3.4, 5.8, 4.1);
    this.keyLight.target.position.set(this.camMidX, 0.9, 0);
    this.keyLight.target.updateMatrixWorld();

    // Update shadow floor position so it stays under fighters
    this.shadowPlane.position.x = this.camMidX;

    if (this.freeOrbit) {
      const lookY = 1.05;
      const cx = this.camMidX + Math.sin(this.orbitYaw) * Math.cos(this.orbitPitch) * this.orbitDist;
      const cy = lookY + Math.sin(this.orbitPitch) * this.orbitDist;
      const cz = Math.cos(this.orbitYaw) * Math.cos(this.orbitPitch) * this.orbitDist;
      this.camera.position.set(cx, Math.max(0.28, cy), cz);
      this.camera.lookAt(this.camMidX, lookY, 0);
    } else {
      // Dynamic fighting camera
      const desiredDist = THREE.MathUtils.clamp(3.35 + sep * 0.55 - this.camPush, 2.85, 5.4);
      this.camDist = THREE.MathUtils.lerp(this.camDist, desiredDist, Math.min(1, dt * 7));

      // Gently decay camera swing & push back toward clean neutral 3/4 profile (Image 2!)
      this.targetCamYaw = THREE.MathUtils.lerp(this.targetCamYaw, 0.04, Math.min(1, dt * 2.2));
      this.camYaw = THREE.MathUtils.lerp(this.camYaw, this.targetCamYaw, Math.min(1, dt * 6));
      this.camPush = THREE.MathUtils.lerp(this.camPush, 0, Math.min(1, dt * 4));

      // Micro hit shake
      let sx = 0;
      let sy = 0;
      if (this.shakeAmp > 0.001) {
        sx = (Math.random() - 0.5) * this.shakeAmp;
        sy = (Math.random() - 0.5) * this.shakeAmp;
        this.shakeAmp = Math.max(0, this.shakeAmp - dt * 0.55);
      }

      const lookY = 1.02;
      const camHeight = 1.24 + (this.camDist - 3.6) * 0.08;
      const cx = this.camMidX + Math.sin(this.camYaw) * this.camDist + sx;
      const cz = Math.cos(this.camYaw) * this.camDist;

      this.camera.position.set(cx, camHeight + sy, cz);
      this.camera.lookAt(this.camMidX + sx * 0.4, lookY + sy * 0.4, 0);
    }

    this.renderer.render(this.scene, this.camera);
  }

  public dispose() {
    this.renderer.dispose();
  }
}
