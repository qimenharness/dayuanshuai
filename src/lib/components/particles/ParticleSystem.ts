import * as THREE from 'three';

// ----- Types -----

export interface EmitterConfig {
	name: string;
	maxParticles: number;
	spawnRate: number; // particles per second
	lifetime: number; // seconds
	color: THREE.Color;
	size: [number, number]; // [min, max]
	speed: [number, number]; // [min, max]
	gravity: number;
	spread: number; // angle spread in radians
	positionOffset: [number, number, number];
	blendMode: THREE.Blending;
	opacityCurve: 'linear' | 'ease-out' | 'ease-in-out';
}

interface Particle {
	position: THREE.Vector3;
	velocity: THREE.Vector3;
	life: number;
	maxLife: number;
	size: number;
	color: THREE.Color;
	active: boolean;
}

// Shaders
const VERTEX_SHADER = /* glsl */ `
attribute float aSize;
attribute float aAlpha;
attribute float aLife;
varying float vAlpha;
varying float vLife;

void main() {
	vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
	gl_PointSize = aSize * (250.0 / -mvPosition.z);
	gl_Position = projectionMatrix * mvPosition;
	vAlpha = aAlpha;
	vLife = aLife;
}
`;

const FRAGMENT_SHADER = /* glsl */ `
uniform vec3 uColor;
varying float vAlpha;
varying float vLife;

void main() {
	vec2 uv = gl_PointCoord - 0.5;
	float dist = length(uv);
	// Soft circle
	float alpha = 1.0 - smoothstep(0.4, 0.5, dist);
	// Glow falloff
	alpha *= exp(-dist * 2.5);
	// Lifecycle fade
	float lifeFade = sin(vLife * 3.14159);
	alpha *= vAlpha * lifeFade;

	if (alpha < 0.01) discard;
	gl_FragColor = vec4(uColor, alpha);
}
`;

// ----- Predefined emitter configs -----

export const EMITTER_CONFIGS: Record<string, EmitterConfig> = {
	'hoof-fire': {
		name: 'hoof-fire',
		maxParticles: 800,
		spawnRate: 60,
		lifetime: 0.6,
		color: new THREE.Color('#ff6a00'),
		size: [2, 5],
		speed: [0.3, 1.5],
		gravity: 2.0,
		spread: Math.PI * 0.3,
		positionOffset: [0, -0.8, 0],
		blendMode: THREE.AdditiveBlending,
		opacityCurve: 'ease-out'
	},
	'blade-trail': {
		name: 'blade-trail',
		maxParticles: 400,
		spawnRate: 80,
		lifetime: 0.4,
		color: new THREE.Color('#ffd700'),
		size: [3, 8],
		speed: [0.5, 2.0],
		gravity: 0.2,
		spread: Math.PI * 0.15,
		positionOffset: [0.5, 0.5, 0],
		blendMode: THREE.AdditiveBlending,
		opacityCurve: 'ease-in-out'
	},
	'cloak-dust': {
		name: 'cloak-dust',
		maxParticles: 500,
		spawnRate: 20,
		lifetime: 2.0,
		color: new THREE.Color('#c9a96e'),
		size: [1, 3],
		speed: [0.1, 0.4],
		gravity: -0.1,
		spread: Math.PI * 0.5,
		positionOffset: [0, 0.2, -0.3],
		blendMode: THREE.NormalBlending,
		opacityCurve: 'linear'
	},
	'think-orbit': {
		name: 'think-orbit',
		maxParticles: 300,
		spawnRate: 30,
		lifetime: 1.5,
		color: new THREE.Color('#7c3aed'),
		size: [1, 4],
		speed: [0.1, 0.3],
		gravity: 0,
		spread: Math.PI * 2,
		positionOffset: [0, 0.8, 0],
		blendMode: THREE.AdditiveBlending,
		opacityCurve: 'ease-in-out'
	},
	'victory-burst': {
		name: 'victory-burst',
		maxParticles: 600,
		spawnRate: 200,
		lifetime: 1.0,
		color: new THREE.Color('#ffd700'),
		size: [2, 6],
		speed: [1.0, 4.0],
		gravity: 0.5,
		spread: Math.PI * 2,
		positionOffset: [0.3, 0.6, 0],
		blendMode: THREE.AdditiveBlending,
		opacityCurve: 'ease-out'
	},
	'error-vortex': {
		name: 'error-vortex',
		maxParticles: 500,
		spawnRate: 100,
		lifetime: 0.8,
		color: new THREE.Color('#dc2626'),
		size: [1, 5],
		speed: [0.5, 2.0],
		gravity: 0.3,
		spread: Math.PI * 1.5,
		positionOffset: [0, 0, 0],
		blendMode: THREE.AdditiveBlending,
		opacityCurve: 'ease-out'
	},
	'ambient-spark': {
		name: 'ambient-spark',
		maxParticles: 200,
		spawnRate: 8,
		lifetime: 3.0,
		color: new THREE.Color('#fbbf24'),
		size: [0.5, 2],
		speed: [0.05, 0.2],
		gravity: 0.05,
		spread: Math.PI * 2,
		positionOffset: [0, 0, 0],
		blendMode: THREE.AdditiveBlending,
		opacityCurve: 'linear'
	}
};

// ----- Main Particle System -----

export class ParticleSystem {
	private pool: Particle[];
	private activeIndices: Set<number>;
	private geometry: THREE.BufferGeometry;
	private material: THREE.ShaderMaterial;
	public points: THREE.Points;

	// Attribute arrays
	private positions: Float32Array;
	private sizes: Float32Array;
	private alphas: Float32Array;
	private lifes: Float32Array;

	// Active emitters: emitter name -> { on, intensity }
	private activeEmitters: Map<string, { on: boolean; intensity: number }> = new Map();
	private emitterTimers: Map<string, number> = new Map();

	// Parent object for relative positioning
	private parent: THREE.Object3D;

	constructor(totalPoolSize: number = 5000) {
		this.pool = [];
		this.activeIndices = new Set();
		this.parent = new THREE.Object3D();

		// Initialize particle pool
		for (let i = 0; i < totalPoolSize; i++) {
			this.pool.push(this.createDeadParticle());
		}

		// Buffer geometry
		this.geometry = new THREE.BufferGeometry();
		this.positions = new Float32Array(totalPoolSize * 3);
		this.sizes = new Float32Array(totalPoolSize);
		this.alphas = new Float32Array(totalPoolSize);
		this.lifes = new Float32Array(totalPoolSize);

		this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
		this.geometry.setAttribute('aSize', new THREE.BufferAttribute(this.sizes, 1));
		this.geometry.setAttribute('aAlpha', new THREE.BufferAttribute(this.alphas, 1));
		this.geometry.setAttribute('aLife', new THREE.BufferAttribute(this.lifes, 1));

		// Shader material
		this.material = new THREE.ShaderMaterial({
			vertexShader: VERTEX_SHADER,
			fragmentShader: FRAGMENT_SHADER,
			uniforms: {
				uColor: { value: new THREE.Color('#ffffff') }
			},
			transparent: true,
			depthWrite: false,
			blending: THREE.AdditiveBlending
		});

		this.points = new THREE.Points(this.geometry, this.material);
		this.parent.add(this.points);
	}

	private createDeadParticle(): Particle {
		return {
			position: new THREE.Vector3(),
			velocity: new THREE.Vector3(),
			life: 0,
			maxLife: 0,
			size: 0,
			color: new THREE.Color(),
			active: false
		};
	}

	/** Get the root object to add to scene */
	getObject(): THREE.Object3D {
		return this.parent;
	}

	/** Enable or disable an emitter */
	setEmitter(name: string, on: boolean, intensity: number = 1.0) {
		if (on) {
			this.activeEmitters.set(name, { on: true, intensity });
			if (!this.emitterTimers.has(name)) {
				this.emitterTimers.set(name, 0);
			}
		} else {
			this.activeEmitters.set(name, { on: false, intensity });
		}
	}

	/** Burst-spawn particles (for one-shot effects like victory) */
	burst(name: string, count: number, origin?: THREE.Vector3) {
		const config = EMITTER_CONFIGS[name];
		if (!config) return;
		const pos = origin || new THREE.Vector3(
			config.positionOffset[0],
			config.positionOffset[1],
			config.positionOffset[2]
		);
		for (let i = 0; i < count; i++) {
			const idx = this.findDeadParticle();
			if (idx === -1) break;
			this.spawnParticle(idx, config, pos);
		}
	}

	private findDeadParticle(): number {
		for (let i = 0; i < this.pool.length; i++) {
			if (!this.pool[i].active) return i;
		}
		return -1;
	}

	private spawnParticle(index: number, config: EmitterConfig, emitterWorldPos: THREE.Vector3) {
		const p = this.pool[index];
		const angle = (Math.random() - 0.5) * config.spread;
		const speed = config.speed[0] + Math.random() * (config.speed[1] - config.speed[0]);
		const baseAngle = Math.random() * Math.PI * 2;
		const elevationAngle = Math.PI / 2 + angle; // bias upward

		// Convert spherical to direction
		p.velocity.set(
			Math.cos(baseAngle) * Math.cos(elevationAngle) * speed,
			Math.sin(elevationAngle) * speed,
			Math.sin(baseAngle) * Math.cos(elevationAngle) * speed
		);

		p.position.copy(emitterWorldPos);
		p.position.x += (Math.random() - 0.5) * 0.1;
		p.position.y += (Math.random() - 0.5) * 0.1;
		p.position.z += (Math.random() - 0.5) * 0.1;

		p.life = config.lifetime;
		p.maxLife = config.lifetime;
		p.size = config.size[0] + Math.random() * (config.size[1] - config.size[0]);
		p.color.copy(config.color);
		p.active = true;
		this.activeIndices.add(index);

		// Update buffer attributes
		const i3 = index * 3;
		this.positions[i3] = p.position.x;
		this.positions[i3 + 1] = p.position.y;
		this.positions[i3 + 2] = p.position.z;
		this.sizes[index] = p.size;
		this.alphas[index] = 1.0;
		this.lifes[index] = 0;
	}

	/** Main update - call every frame */
	update(delta: number, emitterOffsets?: Map<string, THREE.Vector3>) {
		// Clamp delta to avoid large jumps
		const dt = Math.min(delta, 0.1);

		// Process active emitters
		for (const [name, state] of this.activeEmitters) {
			if (!state.on) continue;
			const config = EMITTER_CONFIGS[name];
			if (!config) continue;

			// Accumulate timer
			const timer = (this.emitterTimers.get(name) || 0) + dt;
			const spawnInterval = 1.0 / (config.spawnRate * state.intensity);

			let emitCount = 0;
			while (timer >= spawnInterval && emitCount < 50) {
				const idx = this.findDeadParticle();
				if (idx === -1) break;

				// Get emitter position
				const offset = emitterOffsets?.get(name) || new THREE.Vector3(
					config.positionOffset[0],
					config.positionOffset[1],
					config.positionOffset[2]
				);
				const worldPos = offset.clone();
				this.parent.localToWorld(worldPos);
				// Convert to local space
				this.parent.worldToLocal(worldPos);

				this.spawnParticle(idx, config, worldPos);
				emitCount++;
				this.emitterTimers.set(name, timer - spawnInterval * (emitCount));
			}
			if (emitCount === 0) {
				this.emitterTimers.set(name, timer);
			}
		}

		// Update active particles
		const toDeactivate: number[] = [];
		for (const idx of this.activeIndices) {
			const p = this.pool[idx];
			p.life -= dt;

			if (p.life <= 0) {
				toDeactivate.push(idx);
				// Zero out buffer
				const i3 = idx * 3;
				this.positions[i3] = 0;
				this.positions[i3 + 1] = -999;
				this.positions[i3 + 2] = 0;
				this.sizes[idx] = 0;
				this.alphas[idx] = 0;
				this.lifes[idx] = 0;
				p.active = false;
				continue;
			}

			// Update position
			p.position.x += p.velocity.x * dt;
			p.position.y += p.velocity.y * dt;
			p.position.z += p.velocity.z * dt;

			// Gravity
			const config = EMITTER_CONFIGS[this.getEmitterForParticle(idx)] || EMITTER_CONFIGS['hoof-fire'];
			p.velocity.y -= config.gravity * dt;

			// Update buffers
			const i3 = idx * 3;
			this.positions[i3] = p.position.x;
			this.positions[i3 + 1] = p.position.y;
			this.positions[i3 + 2] = p.position.z;

			const lifeRatio = p.life / p.maxLife;
			this.lifes[idx] = 1.0 - lifeRatio;

			// Opacity curve
			let alpha = lifeRatio;
			const curve = config.opacityCurve;
			if (curve === 'ease-out') {
				alpha = 1.0 - Math.pow(1.0 - lifeRatio, 2);
			} else if (curve === 'ease-in-out') {
				alpha = lifeRatio < 0.5
					? 2.0 * lifeRatio * lifeRatio
					: 1.0 - Math.pow(-2.0 * lifeRatio + 2.0, 2) / 2.0;
			}
			this.alphas[idx] = alpha;
		}

		// Clean up
		for (const idx of toDeactivate) {
			this.activeIndices.delete(idx);
		}

		// Mark attributes as needing update
		this.geometry.attributes.position.needsUpdate = true;
		this.geometry.attributes.aSize.needsUpdate = true;
		this.geometry.attributes.aAlpha.needsUpdate = true;
		this.geometry.attributes.aLife.needsUpdate = true;
	}

	// Simple heuristic to get config for a particle
	private getEmitterForParticle(_idx: number): string {
		// For now return default - in production we'd track which emitter spawned each particle
		return 'hoof-fire';
	}

	/** Set the blend mode on the material */
	setBlendMode(mode: THREE.Blending) {
		this.material.blending = mode;
		this.material.needsUpdate = true;
	}

	dispose() {
		this.geometry.dispose();
		this.material.dispose();
		this.pool = [];
		this.activeIndices.clear();
		this.activeEmitters.clear();
	}
}
