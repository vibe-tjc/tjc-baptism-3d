import * as THREE from 'three';

/**
 * Custom GLSL Living Water (活水) ShaderMaterial for Three.js.
 * Renders flowing directional river currents (+X), dynamic concentric ripples
 * centered on the candidate during immersion, sunlit Fresnel shimmer,
 * and controllable underwater clarity for full-immersion inspection.
 */
export function createLivingWaterMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uClarity: { value: 0.0 },
      uRippleStrength: { value: 0.35 },
      uRippleCenter: { value: new THREE.Vector2(0.42, 0.14) }, // Three.js (X, Z)
      uSunDir: { value: new THREE.Vector3(0.45, 0.82, 0.35).normalize() },
      uShallowColor: { value: new THREE.Color('#47b3c4') },
      uDeepColor: { value: new THREE.Color('#176c82') },
      uFoamColor: { value: new THREE.Color('#f2fbff') },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uRippleStrength;
      uniform vec2 uRippleCenter;

      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying float vWave;
      varying float vRipple;

      float riverWave(vec2 p, float t) {
        // Directional flow moving steadily toward +X (living flowing river!)
        float w1 = sin(p.x * 2.1 - t * 2.4 + sin(p.y * 1.4) * 0.6) * 0.018;
        float w2 = cos(p.x * 4.3 - t * 3.8 - p.y * 2.1) * 0.009;
        float w3 = sin((p.x + p.y * 0.6) * 6.5 - t * 4.6) * 0.005;
        return w1 + w2 + w3;
      }

      float immersionRipple(vec2 p, float t) {
        float d = length(p - uRippleCenter);
        float ring = sin(d * 11.5 - t * 4.8) * exp(-d * 0.95);
        return ring * 0.022 * uRippleStrength;
      }

      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vec2 xz = worldPos.xz;

        float w = riverWave(xz, uTime);
        float r = immersionRipple(xz, uTime);
        worldPos.y += w + r;

        // Finite-difference normal for crisp specular sun glints on moving ripples
        float eps = 0.06;
        float hx = (riverWave(xz + vec2(eps, 0.0), uTime) + immersionRipple(xz + vec2(eps, 0.0), uTime)) - (w + r);
        float hz = (riverWave(xz + vec2(0.0, eps), uTime) + immersionRipple(xz + vec2(0.0, eps), uTime)) - (w + r);
        vNormal = normalize(vec3(-hx / eps, 1.0, -hz / eps));

        vWorldPos = worldPos.xyz;
        vWave = w;
        vRipple = r;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uClarity;
      uniform float uRippleStrength;
      uniform vec2 uRippleCenter;
      uniform vec3 uSunDir;
      uniform vec3 uShallowColor;
      uniform vec3 uDeepColor;
      uniform vec3 uFoamColor;

      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying float vWave;
      varying float vRipple;

      // Riverbank mask matching Blender riverbed_height() so water stays inside channel
      float channelDepthFactor(vec2 xz) {
        // Blender Y = -Three.js Z
        float by = -xz.y;
        float centerY = -0.15 + 0.38 * sin(xz.x * 0.42);
        float dy = abs(by - centerY);
        return clamp(1.0 - smoothstep(1.35, 2.55, dy), 0.0, 1.0);
      }

      void main() {
        vec2 xz = vWorldPos.xz;
        float distEdge = length(xz);
        if (distEdge > 5.18) discard;

        float depth = channelDepthFactor(xz);
        // Smooth shoreline feathering where river meets sandy banks
        float shoreMask = smoothstep(0.02, 0.24, depth);
        if (shoreMask < 0.01) discard;

        vec3 N = normalize(vNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);

        // Flowing river current streaks moving steadily along +X
        float flowPattern1 = sin(xz.x * 3.8 - uTime * 3.2 + sin(xz.y * 2.8) * 1.1);
        float flowPattern2 = sin(xz.x * 8.2 - uTime * 5.0 + xz.y * 4.5);
        float streak = smoothstep(0.58, 0.96, flowPattern1 * 0.65 + flowPattern2 * 0.35) * 0.22;

        // Concentric ripple crests around candidate
        float dCand = length(xz - uRippleCenter);
        float rippleRing = smoothstep(0.55, 0.95, sin(dCand * 11.5 - uTime * 4.8))
                         * exp(-dCand * 0.85) * uRippleStrength * 0.42;

        // Shoreline gentle foam
        float shoreFoam = (1.0 - smoothstep(0.08, 0.42, depth)) * 0.38;

        // Sun specular shimmer
        vec3 H = normalize(uSunDir + V);
        float spec = pow(max(dot(N, H), 0.0), 96.0) * 0.95;

        // Base color blends shallow turquoise to deep river cerulean
        vec3 waterCol = mix(uShallowColor, uDeepColor, depth * 0.72);
        waterCol = mix(waterCol, vec3(0.84, 0.95, 0.98), fresnel * 0.55);
        waterCol += uFoamColor * (streak + rippleRing + shoreFoam);
        waterCol += vec3(1.0, 0.97, 0.88) * spec;

        // Clarity mode lowers opacity significantly so underwater face-down full immersion is crystal clear
        float baseAlpha = mix(0.56, 0.22, uClarity);
        float alpha = clamp((baseAlpha + fresnel * (0.28 - uClarity * 0.14) + rippleRing * 0.35 + shoreFoam * 0.3), 0.12, 0.84);
        alpha *= shoreMask;

        // Crisp subtle cutaway rim highlight at outer diorama edge
        float rim = smoothstep(5.02, 5.17, distEdge);
        waterCol = mix(waterCol, vec3(0.75, 0.94, 0.98), rim * 0.45);

        gl_FragColor = vec4(waterCol, alpha);
      }
    `,
  });
}

/**
 * Translucent cutaway water volume skirt at the outer cylinder wall
 * so users immediately perceive the depth of the living river channel.
 */
export function createWaterCutawayWall() {
  const radius = 5.17;
  const segs = 128;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const ang = t * Math.PI * 2;
    const x = Math.cos(ang) * radius;
    const z = Math.sin(ang) * radius;
    // Estimate riverbed depth matching Blender riverbed_height(x, -z)
    const by = -z;
    const centerY = -0.15 + 0.38 * Math.sin(x * 0.42);
    const dy = by - centerY;
    let bedY = -1.2;
    if (dy < -1.8) {
      const k = Math.min(1, (-1.8 - dy) / 3.4);
      bedY = -1.18 + 1.52 * Math.pow(k, 1.45);
    } else if (dy > 1.75) {
      const k = Math.min(1, (dy - 1.75) / 3.45);
      bedY = -1.18 + 2.35 * Math.pow(k, 1.28);
    } else {
      const norm = dy / 1.8;
      bedY = -1.2 + 0.14 * norm * norm;
    }

    const topY = Math.max(bedY, 0.0);
    const botY = Math.min(bedY, 0.0);
    positions.push(x, topY, z);
    positions.push(x, botY, z);
    uvs.push(t, 1);
    uvs.push(t, 0);

    if (i < segs) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#23859d'),
    transparent: true,
    opacity: 0.32,
    roughness: 0.15,
    metalness: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'WaterCutawayVolume';
  return mesh;
}
