<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import * as THREE from 'three';
  import { ParticleSystem, EMITTER_CONFIGS } from '../particles/ParticleSystem';
  import { appStore, type AnimationState } from '../../stores/appStore';

  let canvasContainer: HTMLDivElement;

  // Three.js objects
  let renderer: THREE.WebGLRenderer;
  let scene: THREE.Scene;
  let camera: THREE.PerspectiveCamera;
  let particleSystem: ParticleSystem;
  let warriorGroup: THREE.Group;
  let swordGlow: THREE.Mesh;
  let clock = new THREE.Clock();
  let rafId: number;
  let animationState: AnimationState = 'idle';

  // Subscribe to state changes
  const unsub = appStore.subscribe(state => {
    if (state.animationState !== animationState) {
      updateParticleState(state.animationState);
      animationState = state.animationState;
    }
  });

  function updateParticleState(state: AnimationState) {
    if (!particleSystem) return;
    for (const name of Object.keys(EMITTER_CONFIGS)) {
      particleSystem.setEmitter(name, false);
    }
    switch (state) {
      case 'idle':
        particleSystem.setEmitter('hoof-fire', true, 0.4);
        particleSystem.setEmitter('cloak-dust', true, 0.5);
        particleSystem.setEmitter('ambient-spark', true, 0.3);
        break;
      case 'listening':
        particleSystem.setEmitter('hoof-fire', true, 0.2);
        particleSystem.setEmitter('cloak-dust', true, 0.3);
        break;
      case 'thinking':
        particleSystem.setEmitter('think-orbit', true, 1.0);
        particleSystem.setEmitter('cloak-dust', true, 0.3);
        break;
      case 'responding':
        particleSystem.setEmitter('blade-trail', true, 1.0);
        particleSystem.setEmitter('hoof-fire', true, 0.8);
        particleSystem.setEmitter('cloak-dust', true, 0.5);
        break;
      case 'success':
        particleSystem.burst('victory-burst', 200);
        particleSystem.setEmitter('hoof-fire', true, 0.3);
        particleSystem.setEmitter('cloak-dust', true, 0.3);
        particleSystem.setEmitter('ambient-spark', true, 0.3);
        break;
      case 'error':
        particleSystem.setEmitter('error-vortex', true, 1.0);
        particleSystem.setEmitter('cloak-dust', true, 0.2);
        break;
    }
  }

  function buildWarriorModel(): THREE.Group {
    const group = new THREE.Group();

    // Body (torso)
    const bodyGeo = new THREE.SphereGeometry(0.35, 0.45, 0.3, 24, 16);
    const bodyMat = new THREE.MeshStandardMaterial({ color: '#c9a96e', roughness: 0.6, metalness: 0.4 });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.set(0, 0.3, 0);
    group.add(body);

    // Head
    const headGeo = new THREE.SphereGeometry(0.2, 24, 24);
    const headMat = new THREE.MeshStandardMaterial({ color: '#c9a96e', roughness: 0.5, metalness: 0.3 });
    const head = new THREE.Mesh(headGeo, headMat);
    head.position.set(0, 1.0, 0);
    group.add(head);

    // Helmet base
    const helmGeo = new THREE.CylinderGeometry(0.1, 0.22, 0.15, 8);
    const helmMat = new THREE.MeshStandardMaterial({ color: '#b8860b', roughness: 0.3, metalness: 0.8 });
    const helmet = new THREE.Mesh(helmGeo, helmMat);
    helmet.position.set(0, 1.05, 0);
    group.add(helmet);

    // Helmet plume
    const plumeGeo = new THREE.CylinderGeometry(0.06, 0.1, 0.08, 4);
    const plumeMat = new THREE.MeshStandardMaterial({
      color: '#ffd700', roughness: 0.2, metalness: 0.9,
      emissive: '#ffd700', emissiveIntensity: 0.3
    });
    const plume = new THREE.Mesh(plumeGeo, plumeMat);
    plume.position.set(0, 1.15, 0);
    group.add(plume);

    // Shoulders
    const shoulderGeo = new THREE.SphereGeometry(0.15, 12, 8);
    const shoulderMat = new THREE.MeshStandardMaterial({ color: '#8b7355', roughness: 0.4, metalness: 0.7 });
    const leftShoulder = new THREE.Mesh(shoulderGeo, shoulderMat);
    leftShoulder.position.set(-0.35, 0.6, 0);
    group.add(leftShoulder);
    const rightShoulder = new THREE.Mesh(shoulderGeo, shoulderMat);
    rightShoulder.position.set(0.35, 0.6, 0);
    group.add(rightShoulder);

    // Sword blade
    const bladeGeo = new THREE.BoxGeometry(0.06, 0.8, 0.04);
    const bladeMat = new THREE.MeshStandardMaterial({
      color: '#e0e0e0', roughness: 0.2, metalness: 0.95,
      emissive: '#ffd700', emissiveIntensity: 0.3
    });
    swordGlow = new THREE.Mesh(bladeGeo, bladeMat);
    swordGlow.position.set(0.7, 0.6, 0.1);
    swordGlow.rotation.z = 0.6;
    group.add(swordGlow);

    // Sword handle
    const handleGeo = new THREE.BoxGeometry(0.05, 0.2, 0.05);
    const handleMat = new THREE.MeshStandardMaterial({ color: '#4a3728', roughness: 0.7, metalness: 0.2 });
    const handle = new THREE.Mesh(handleGeo, handleMat);
    handle.position.set(0.65, 0.15, 0.1);
    handle.rotation.z = 0.6;
    group.add(handle);

    // Cape
    const capeGeo = new THREE.PlaneGeometry(0.7, 1.0);
    const capeMat = new THREE.MeshStandardMaterial({ color: '#8b0000', roughness: 0.8, metalness: 0.1, side: THREE.DoubleSide });
    const cape = new THREE.Mesh(capeGeo, capeMat);
    cape.position.set(0, 0.2, -0.35);
    cape.rotation.x = -0.2;
    group.add(cape);

    // Ground ring
    const ringGeo = new THREE.TorusGeometry(0.4, 0.03, 8, 24);
    const ringMat = new THREE.MeshStandardMaterial({
      color: '#ffd700', roughness: 0.3, metalness: 0.8,
      emissive: '#ffd700', emissiveIntensity: 0.2
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(0, -1.3, 0);
    ring.rotation.x = -Math.PI / 2;
    group.add(ring);

    return group;
  }

  onMount(() => {
    // Scene setup
    scene = new THREE.Scene();

    // Camera
    camera = new THREE.PerspectiveCamera(45, canvasContainer.clientWidth / canvasContainer.clientHeight, 0.1, 20);
    camera.position.set(0, 0.3, 3.5);

    // Renderer with transparency
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(canvasContainer.clientWidth, canvasContainer.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);
    canvasContainer.appendChild(renderer.domElement);

    // Lights
    scene.add(new THREE.AmbientLight(0xffffff, 0.6));
    const keyLight = new THREE.DirectionalLight('#ffd700', 1.2);
    keyLight.position.set(2, 2, 3);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight('#4a90d9', 0.6);
    rimLight.position.set(-1, 1, -2);
    scene.add(rimLight);
    const fillLight = new THREE.DirectionalLight('#ff8c42', 0.3);
    fillLight.position.set(0, -0.5, 1);
    scene.add(fillLight);

    // Build warrior model
    warriorGroup = buildWarriorModel();
    scene.add(warriorGroup);

    // Particle system
    particleSystem = new ParticleSystem(3000);
    scene.add(particleSystem.getObject());

    // Start idle state
    updateParticleState('idle');

    // Handle resize
    const resizeObserver = new ResizeObserver(() => {
      if (!canvasContainer || !renderer) return;
      const w = canvasContainer.clientWidth;
      const h = canvasContainer.clientHeight;
      renderer.setSize(w, h);
      camera.aspect = w / Math.max(h, 1);
      camera.updateProjectionMatrix();
    });
    resizeObserver.observe(canvasContainer);

    // Animation loop
    function animate() {
      rafId = requestAnimationFrame(animate);
      const delta = Math.min(clock.getDelta(), 0.1);

      // Update particles
      if (particleSystem && warriorGroup) {
        const offsets = new Map<string, THREE.Vector3>();
        offsets.set('hoof-fire', new THREE.Vector3(0, -1.2, 0));
        offsets.set('blade-trail', new THREE.Vector3(0.8, 0.6, 0.2));
        offsets.set('cloak-dust', new THREE.Vector3(0, 0.1, -0.6));
        offsets.set('think-orbit', new THREE.Vector3(0, 1.2, 0));
        offsets.set('victory-burst', new THREE.Vector3(0, 0.5, 0));
        offsets.set('error-vortex', new THREE.Vector3(0, 0, 0));
        offsets.set('ambient-spark', new THREE.Vector3(0, 0.5, 0));
        particleSystem.update(delta, offsets);
      }

      // Warrior idle animation
      if (warriorGroup) {
        warriorGroup.position.y = Math.sin(Date.now() * 0.002) * 0.05;
      }

      // Sword glow pulse
      if (swordGlow?.material) {
        const mat = swordGlow.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = 0.3 + Math.sin(Date.now() * 0.005) * 0.2;
      }

      renderer.render(scene, camera);
    }
    animate();

    return () => {
      resizeObserver.disconnect();
    };
  });

  onDestroy(() => {
    unsub();
    if (rafId) cancelAnimationFrame(rafId);
    particleSystem?.dispose();
    renderer?.dispose();
  });
</script>

<div bind:this={canvasContainer} class="pet-canvas"></div>

<style>
  .pet-canvas {
    width: 100%;
    height: 100%;
    position: absolute;
    top: 0;
    left: 0;
    pointer-events: none;
  }
  .pet-canvas :global(canvas) {
    pointer-events: auto;
    display: block;
  }
</style>
