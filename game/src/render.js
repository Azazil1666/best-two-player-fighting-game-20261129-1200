// render.js — Three.js scene: fighter meshes, poses, sparks, screen shake, HUD updates

const RENDER = (() => {
  let renderer, scene, camera;
  let arenaGroup, pillarMeshes = [];
  let torchLights = [];
  let ambientLight, hemisphereLight;
  let floorMesh, skyMesh;
  let emberParticles = [];
  let fogMeshes = [];
  let f1Group, f2Group;
  let f1Parts = {}, f2Parts = {};

  // Live spark sprites
  let sparkGroup;
  let activeSparks = []; // { mesh, timer, maxTimer }

  // Shake state
  let shakeX = 0, shakeY = 0;

  const THREE = window.THREE;

  // ── Helper: build a fighter mesh group from body def ──────────────────────
  function buildFighterMesh(defName) {
    const bd = BODY_DEF[defName];
    const group = new THREE.Group();
    const parts = {};

    function mat(color, emissive, emissiveInt) {
      return new THREE.MeshLambertMaterial({
        color: color,
        emissive: emissive || 0x000000,
        emissiveIntensity: emissiveInt || 0,
      });
    }

    // Torso / chest
    const torsoGeo = new THREE.BoxGeometry(bd.bodyW, bd.bodyH, bd.bodyD);
    const torsoMesh = new THREE.Mesh(torsoGeo, mat(bd.bodyColor, bd.accentColor, 0.25));
    torsoMesh.position.set(0, bd.bodyH * 0.5 + bd.legH, 0);
    group.add(torsoMesh);
    parts.torso = torsoMesh;

    // Shoulder plates
    const shoulderGeo = new THREE.BoxGeometry(bd.shoulderW, bd.shoulderH, bd.shoulderD);
    const shoulderMesh = new THREE.Mesh(shoulderGeo, mat(bd.accentColor, bd.glowColor || bd.accentColor, 0.45));
    shoulderMesh.position.set(0, bd.bodyH + bd.legH - 0.05, 0);
    group.add(shoulderMesh);
    parts.shoulders = shoulderMesh;

    // Head
    const headGeo = new THREE.SphereGeometry(bd.headR, 10, 8);
    const headMesh = new THREE.Mesh(headGeo, mat(bd.headColor, bd.bodyColor, 0.2));
    headMesh.position.set(0, bd.bodyH + bd.legH + bd.headR + 0.05, 0);
    group.add(headMesh);
    parts.head = headMesh;

    // Eye/glow dot
    const eyeGeo = new THREE.SphereGeometry(bd.headR * 0.22, 6, 5);
    const eyeMesh = new THREE.Mesh(eyeGeo, mat(bd.eyeColor, bd.eyeColor, 1.0));
    eyeMesh.position.set(bd.headR * 0.5, bd.bodyH + bd.legH + bd.headR * 1.1, bd.headR * 0.85);
    group.add(eyeMesh);
    parts.eye = eyeMesh;

    // Left leg
    const legGeo = new THREE.BoxGeometry(bd.legW, bd.legH, bd.legW * 0.9);
    const legMatL = mat(bd.legColor, 0x000000, 0);
    const lLeg = new THREE.Mesh(legGeo, legMatL);
    lLeg.position.set(-bd.bodyW * 0.22, bd.legH * 0.5, 0);
    group.add(lLeg);
    parts.legL = lLeg;

    // Right leg
    const legMatR = mat(bd.legColor, 0x000000, 0);
    const rLeg = new THREE.Mesh(legGeo.clone(), legMatR);
    rLeg.position.set(bd.bodyW * 0.22, bd.legH * 0.5, 0);
    group.add(rLeg);
    parts.legR = rLeg;

    // Left arm
    const armGeo = new THREE.BoxGeometry(bd.armW, bd.armH, bd.armW);
    const armMatL = mat(bd.bodyColor, bd.accentColor, 0.1);
    const lArm = new THREE.Mesh(armGeo, armMatL);
    lArm.position.set(-bd.bodyW * 0.5 - bd.armW * 0.5, bd.bodyH * 0.7 + bd.legH, 0);
    group.add(lArm);
    parts.armL = lArm;

    // Right arm
    const armMatR = mat(bd.bodyColor, bd.accentColor, 0.1);
    const rArm = new THREE.Mesh(armGeo.clone(), armMatR);
    rArm.position.set(bd.bodyW * 0.5 + bd.armW * 0.5, bd.bodyH * 0.7 + bd.legH, 0);
    group.add(rArm);
    parts.armR = rArm;

    // Fist / punch hitbox indicator (small box at punch end)
    const fistGeo = new THREE.BoxGeometry(bd.armW * 1.4, bd.armW * 1.4, bd.armW * 1.4);
    const fistMesh = new THREE.Mesh(fistGeo, mat(bd.accentColor, bd.glowColor || bd.accentColor, 0.5));
    // Will be repositioned in pose application
    fistMesh.position.set(bd.bodyW * 0.5 + bd.armW, bd.bodyH * 0.7 + bd.legH, 0);
    group.add(fistMesh);
    parts.fist = fistMesh;

    // Topknot for Bara / headband for Petir
    if (defName === 'BARA') {
      const knotGeo = new THREE.CylinderGeometry(0.07, 0.04, 0.22, 7);
      const knot = new THREE.Mesh(knotGeo, mat(0x331100, 0x000000, 0));
      knot.position.set(0, bd.bodyH + bd.legH + bd.headR * 2 + 0.1, 0);
      group.add(knot);
      parts.topknot = knot;
    } else {
      // Petir headband — thin box
      const bandGeo = new THREE.BoxGeometry(bd.headR * 2.1, 0.07, bd.headR * 0.4);
      const band = new THREE.Mesh(bandGeo, mat(0x88ddff, 0x66aaff, 0.5));
      band.position.set(0, bd.bodyH + bd.legH + bd.headR * 1.6, bd.headR * 0.6);
      group.add(band);
      parts.headband = band;
      // Long coat trailing behind
      const coatGeo = new THREE.BoxGeometry(bd.bodyW * 0.6, bd.bodyH * 0.6, 0.12);
      const coat = new THREE.Mesh(coatGeo, mat(0x1a3a77, 0x0a1a44, 0));
      coat.position.set(0, bd.bodyH * 0.3 + bd.legH, -bd.bodyD * 0.5);
      group.add(coat);
      parts.coat = coat;
    }

    return { group, parts };
  }

  // ── Pose application ──────────────────────────────────────────────────────
  function applyPose(defName, parts, fighter, flashActive) {
    const bd = BODY_DEF[defName];
    const totalH = bd.legH + bd.bodyH;
    const facing = fighter.facing; // 1=right, -1=left

    // Flash white on hit
    const flashColor = flashActive ? 0xffffff : null;
    function setColor(mesh, normal, emissive, emissiveInt) {
      if (flashColor !== null) {
        mesh.material.color.setHex(flashColor);
        mesh.material.emissive.setHex(flashColor);
        mesh.material.emissiveIntensity = 0.8;
      } else {
        mesh.material.color.setHex(normal);
        if (emissive !== undefined) mesh.material.emissive.setHex(emissive);
        if (emissiveInt !== undefined) mesh.material.emissiveIntensity = emissiveInt;
      }
    }

    // Reset arm/leg rotations
    parts.armL.rotation.set(0, 0, 0);
    parts.armR.rotation.set(0, 0, 0);
    parts.legL.rotation.set(0, 0, 0);
    parts.legR.rotation.set(0, 0, 0);
    parts.torso.rotation.set(0, 0, 0);
    parts.fist.visible = false;

    const armBaseX = bd.bodyW * 0.5 + bd.armW * 0.5;
    const armBaseY = bd.bodyH * 0.7 + bd.legH;
    const fistOffX = armBaseX + bd.armW * 0.5 + bd.armW * 0.7;

    // Pose by state
    switch (fighter.state) {
      case FSTATE.IDLE: {
        // Idle breathing — slight bob
        const bob = Math.sin(Date.now() * 0.003) * 0.03;
        parts.torso.position.y = bd.bodyH * 0.5 + bd.legH + bob;
        parts.head.position.y = bd.bodyH + bd.legH + bd.headR + 0.05 + bob;
        // Guard arms up
        parts.armL.rotation.z = Math.PI * 0.15 * facing;
        parts.armR.rotation.z = -Math.PI * 0.15 * facing;
        break;
      }
      case FSTATE.WALK: {
        const phase = Date.now() * 0.008;
        parts.legL.rotation.x = Math.sin(phase) * 0.4;
        parts.legR.rotation.x = -Math.sin(phase) * 0.4;
        parts.armL.rotation.x = -Math.sin(phase) * 0.3;
        parts.armR.rotation.x = Math.sin(phase) * 0.3;
        break;
      }
      case FSTATE.JUMP: {
        // Legs tucked up
        parts.legL.rotation.x = -0.6;
        parts.legR.rotation.x = -0.6;
        parts.armL.rotation.z = Math.PI * 0.4;
        parts.armR.rotation.z = -Math.PI * 0.4;
        break;
      }
      case FSTATE.JAB: case FSTATE.AIR_JAB: {
        // Punch arm extends toward opponent (facing direction)
        const extendArm = facing > 0 ? parts.armR : parts.armL;
        const retractArm = facing > 0 ? parts.armL : parts.armR;
        const extendSign = facing > 0 ? 1 : -1;
        extendArm.rotation.z = -extendSign * Math.PI * 0.5;
        extendArm.position.x = extendSign * (armBaseX + 0.3);
        retractArm.rotation.z = extendSign * Math.PI * 0.25;
        // Show fist
        parts.fist.visible = true;
        parts.fist.position.set(extendSign * fistOffX, armBaseY, 0);
        setColor(parts.fist, bd.accentColor, bd.glowColor || bd.accentColor, 0.5);
        break;
      }
      case FSTATE.HEAVY: {
        // Wide overhead wind-up swing
        parts.armL.rotation.z = Math.PI * 0.6;
        parts.armR.rotation.z = Math.PI * 0.6;
        parts.armL.rotation.x = -0.4;
        parts.armR.rotation.x = -0.4;
        const extendSign2 = facing;
        parts.fist.visible = true;
        parts.fist.position.set(extendSign2 * (fistOffX + 0.2), armBaseY + 0.3, 0);
        setColor(parts.fist, bd.accentColor, bd.glowColor || bd.accentColor, 0.7);
        break;
      }
      case FSTATE.BLOCK: {
        // Cross arms in front
        parts.armL.rotation.z = Math.PI * 0.45 * facing;
        parts.armR.rotation.z = -Math.PI * 0.35 * facing;
        parts.armL.rotation.x = -0.3;
        parts.armR.rotation.x = -0.3;
        parts.torso.rotation.z = -facing * 0.08;
        break;
      }
      case FSTATE.HIT: {
        // Recoil lean back
        parts.torso.rotation.z = facing * 0.2;
        parts.head.rotation.z = facing * 0.15;
        parts.armL.rotation.z = -Math.PI * 0.3;
        parts.armR.rotation.z = Math.PI * 0.3;
        break;
      }
      case FSTATE.KO: {
        // Crumple to ground
        parts.torso.rotation.z = -facing * Math.PI * 0.4;
        parts.torso.rotation.x = 0.3;
        parts.head.rotation.z = -facing * 0.5;
        parts.armL.rotation.z = Math.PI * 0.6;
        parts.armR.rotation.z = Math.PI * 0.6;
        parts.legL.rotation.x = 0.5;
        parts.legR.rotation.x = -0.3;
        break;
      }
      case FSTATE.SPECIAL: {
        // Bara: ember bolt throw pose; Petir: lightning dash pose
        if (defName === 'BARA') {
          const throwSign = facing;
          parts.armR.rotation.z = -throwSign * Math.PI * 0.65;
          parts.armR.rotation.x = -0.2;
          parts.armL.rotation.z = throwSign * Math.PI * 0.2;
          parts.fist.visible = true;
          parts.fist.position.set(throwSign * fistOffX, armBaseY + 0.1, 0);
          setColor(parts.fist, 0xff9900, 0xff6600, 0.9);
        } else {
          // Petir dash — lean forward
          parts.torso.rotation.z = -facing * 0.35;
          parts.armL.rotation.z = -facing * Math.PI * 0.5;
          parts.armR.rotation.z = -facing * Math.PI * 0.5;
          parts.legR.rotation.x = 0.4;
        }
        break;
      }
      case FSTATE.FINISHER: {
        // Dramatic rising pose for Bara (Emberfall uppercut), slam for Petir (Skystrike)
        if (defName === 'BARA') {
          parts.armR.rotation.z = -facing * Math.PI * 0.9;
          parts.armR.position.y = armBaseY + 0.5;
          parts.torso.rotation.z = -facing * 0.15;
          parts.fist.visible = true;
          parts.fist.position.set(facing * fistOffX * 0.7, armBaseY + 0.7, 0);
          setColor(parts.fist, 0xff5500, 0xff9900, 1.0);
        } else {
          // Petir slams downward
          parts.armL.rotation.z = -facing * Math.PI * 0.4;
          parts.armR.rotation.z = -facing * Math.PI * 0.4;
          parts.armL.rotation.x = 0.5;
          parts.armR.rotation.x = 0.5;
          parts.fist.visible = true;
          parts.fist.position.set(0, armBaseY - 0.3, 0.3);
          setColor(parts.fist, 0x88ddff, 0x66aaff, 1.0);
        }
        break;
      }
    }

    // Apply flash colours to body parts
    setColor(parts.torso, bd.bodyColor, bd.accentColor, 0.15);
    setColor(parts.head, bd.headColor, bd.bodyColor, 0.1);
    setColor(parts.shoulders, bd.accentColor, bd.glowColor || bd.accentColor, 0.3);
    setColor(parts.armL, bd.bodyColor, bd.accentColor, 0.1);
    setColor(parts.armR, bd.bodyColor, bd.accentColor, 0.1);
    setColor(parts.legL, bd.legColor, 0x000000, 0);
    setColor(parts.legR, bd.legColor, 0x000000, 0);
  }

  // ── Ember particle sprites ─────────────────────────────────────────────────
  let emberSprites = [];

  function buildEmberSprite() {
    const geo = new THREE.PlaneGeometry(0.08, 0.08);
    const mat = new THREE.MeshBasicMaterial({ color: 0xff7700, transparent: true, opacity: 0.8, depthWrite: false });
    const mesh = new THREE.Mesh(geo, mat);
    return mesh;
  }

  // ── Build the whole scene ─────────────────────────────────────────────────
  function init(canvas) {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
    renderer.setSize(CONFIG.CANVAS_WIDTH, CONFIG.CANVAS_HEIGHT);
    renderer.setClearColor(0x05030a, 1);
    renderer.shadowMap.enabled = true;

    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x0a0510, 0.08);

    // Camera — fixed side view, slight angle
    camera = new THREE.PerspectiveCamera(55, CONFIG.CANVAS_WIDTH / CONFIG.CANVAS_HEIGHT, 0.1, 100);
    camera.position.set(0, 1.4, 11);
    camera.lookAt(0, 1.0, 0);

    // Lights
    ambientLight = new THREE.AmbientLight(0x22110a, 1.3);
    scene.add(ambientLight);
    hemisphereLight = new THREE.HemisphereLight(0xff7722, 0x111111, 0.45);
    scene.add(hemisphereLight);
    const keyLight = new THREE.DirectionalLight(0xffeedd, 0.5);
    keyLight.position.set(0, 4, 6);
    scene.add(keyLight);

    // Floor — dark stone
    const floorGeo = new THREE.PlaneGeometry(CONFIG.WORLD_WIDTH * 1.2, 5);
    const floorMat = new THREE.MeshLambertMaterial({ color: 0x1a1210, side: THREE.DoubleSide });
    floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = CONFIG.FLOOR_Y;
    scene.add(floorMesh);

    // Floor edge highlight strip
    const edgeGeo = new THREE.PlaneGeometry(CONFIG.WORLD_WIDTH * 1.2, 0.1);
    const edgeMat = new THREE.MeshBasicMaterial({ color: 0x442200 });
    const edgeMesh = new THREE.Mesh(edgeGeo, edgeMat);
    edgeMesh.rotation.x = -Math.PI / 2;
    edgeMesh.position.set(0, CONFIG.FLOOR_Y + 0.001, 0);
    scene.add(edgeMesh);

    // Pillars — dark stone columns with orange-lit tops
    arenaGroup = new THREE.Group();
    const pillarPositions = [-5.5, -3.5, -1.0, 1.0, 3.5, 5.5];
    for (const px of pillarPositions) {
      const pillarGeo = new THREE.CylinderGeometry(0.22, 0.26, 5.5, 10);
      const pillarMat = new THREE.MeshLambertMaterial({ color: 0x1c1510 });
      const pillar = new THREE.Mesh(pillarGeo, pillarMat);
      pillar.position.set(px, CONFIG.FLOOR_Y + 2.75, -3.5);
      arenaGroup.add(pillar);
      pillarMeshes.push(pillar);

      // Pillar cap
      const capGeo = new THREE.BoxGeometry(0.6, 0.18, 0.6);
      const capMat = new THREE.MeshLambertMaterial({ color: 0x2a1c14 });
      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.set(px, CONFIG.FLOOR_Y + 5.6, -3.5);
      arenaGroup.add(cap);

      // Torch flame (small glowing box)
      const flameGeo = new THREE.SphereGeometry(0.14, 6, 5);
      const flameMat = new THREE.MeshBasicMaterial({ color: 0xff6600 });
      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.set(px, CONFIG.FLOOR_Y + 5.9, -3.5);
      arenaGroup.add(flame);

      // Point light at torch
      const ptLight = new THREE.PointLight(0xff5500, 1.2, 8);
      ptLight.position.set(px, CONFIG.FLOOR_Y + 6.0, -2.5);
      arenaGroup.add(ptLight);
      torchLights.push({ light: ptLight, flame: flame, x: px });
    }

    // Background wall — very dark, far plane
    const bgGeo = new THREE.PlaneGeometry(CONFIG.WORLD_WIDTH * 1.5, 10);
    const bgMat = new THREE.MeshBasicMaterial({ color: 0x060308 });
    skyMesh = new THREE.Mesh(bgGeo, bgMat);
    skyMesh.position.set(0, 2, -7);
    arenaGroup.add(skyMesh);

    scene.add(arenaGroup);

    // Fighter meshes
    const f1Built = buildFighterMesh('BARA');
    f1Group = f1Built.group;
    f1Parts = f1Built.parts;
    scene.add(f1Group);

    const f2Built = buildFighterMesh('PETIR');
    f2Group = f2Built.group;
    f2Parts = f2Built.parts;
    scene.add(f2Group);

    // Spark group
    sparkGroup = new THREE.Group();
    scene.add(sparkGroup);

    // Ember particle sprites
    for (let i = 0; i < STAGE.embers.length; i++) {
      const sprite = buildEmberSprite();
      scene.add(sprite);
      emberSprites.push(sprite);
    }
  }

  // ── Spawn a hit spark ─────────────────────────────────────────────────────
  function spawnSpark(x, y, isBlock) {
    const color = isBlock ? 0x44aaff : 0xffee44;
    const count = isBlock ? 6 : 10;
    for (let i = 0; i < count; i++) {
      const geo = new THREE.PlaneGeometry(0.12 + Math.random() * 0.14, 0.12 + Math.random() * 0.14);
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, depthWrite: false });
      const mesh = new THREE.Mesh(geo, mat);
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.5 + Math.random() * 1.5;
      mesh.position.set(x + Math.cos(angle) * 0.2, y + Math.sin(angle) * 0.2, 0.1);
      mesh.userData.vx = Math.cos(angle) * speed;
      mesh.userData.vy = Math.sin(angle) * speed;
      sparkGroup.add(mesh);
      activeSparks.push({ mesh, timer: 0, maxTimer: 0.25 + Math.random() * 0.1 });
    }
  }

  // ── Projectile mesh ───────────────────────────────────────────────────────
  let projectileMesh = null;
  function ensureProjectileMesh() {
    if (!projectileMesh) {
      const geo = new THREE.SphereGeometry(0.22, 8, 7);
      const mat = new THREE.MeshBasicMaterial({ color: 0xff6600 });
      projectileMesh = new THREE.Mesh(geo, mat);
      scene.add(projectileMesh);
    }
    return projectileMesh;
  }

  // ── Main render/update call ───────────────────────────────────────────────
  function update(game, dt) {
    if (!renderer) return;

    const f1 = game.f1;
    const f2 = game.f2;
    const totalTime = game.totalTime || 0;

    // Screen shake
    shakeX *= CONFIG.SHAKE_DECAY;
    shakeY *= CONFIG.SHAKE_DECAY;
    if (game.shakeIntensity > 0.01) {
      shakeX += (Math.random() - 0.5) * game.shakeIntensity * 0.04;
      shakeY += (Math.random() - 0.5) * game.shakeIntensity * 0.04;
      game.shakeIntensity *= CONFIG.SHAKE_DECAY;
    }
    camera.position.set(shakeX, 1.4 + shakeY, 11);
    camera.lookAt(shakeX * 0.3, 1.0 + shakeY * 0.3, 0);

    // Update stage
    STAGE.update(dt, totalTime);

    // Torch flicker
    for (let i = 0; i < torchLights.length; i++) {
      const tf = torchLights[i];
      const tk = STAGE.torches[i];
      tf.light.intensity = tk.flicker * 1.4;
      const fc = Math.floor(tk.flicker * 0xff);
      tf.flame.material.color.setRGB(1.0, fc / 0xff * 0.4, 0);
    }

    // Ember particles
    for (let i = 0; i < emberSprites.length && i < STAGE.embers.length; i++) {
      const e = STAGE.embers[i];
      const s = emberSprites[i];
      s.position.set(e.x, e.y, -1.5 + (i % 3) * 0.5);
      const alpha = Math.min(1, e.life < 0.2 ? e.life / 0.2 : (1 - e.life) * 1.5);
      s.material.opacity = alpha * 0.7 * e.bright;
      s.material.color.setRGB(1.0, 0.4 + e.bright * 0.3, 0.0);
    }

    // Fighter 1 position
    f1Group.position.set(f1.x, f1.y - CONFIG.FLOOR_Y, 0);
    f1Group.scale.set(f1.facing, 1, 1);
    applyPose('BARA', f1Parts, f1, f1.hitFlashTimer > 0);
    if (f1.hitFlashTimer > 0) f1.hitFlashTimer--;

    // Fighter 2 position
    f2Group.position.set(f2.x, f2.y - CONFIG.FLOOR_Y, 0);
    f2Group.scale.set(f2.facing, 1, 1);
    applyPose('PETIR', f2Parts, f2, f2.hitFlashTimer > 0);
    if (f2.hitFlashTimer > 0) f2.hitFlashTimer--;

    // Projectile (Bara ember bolt)
    if (f1.projectile && !f1.projectile.hit) {
      const pm = ensureProjectileMesh();
      pm.visible = true;
      pm.position.set(f1.projectile.x, f1.projectile.y - CONFIG.FLOOR_Y + 0.3, 0);
      pm.material.color.setHex(0xff6600);
      // Pulsing glow
      const pulse = 0.6 + 0.4 * Math.sin(totalTime * 15);
      pm.material.color.setRGB(1.0, 0.3 + pulse * 0.3, 0);
    } else {
      if (projectileMesh) projectileMesh.visible = false;
    }
    // Petir has no visible projectile (dash is body-based)

    // Update sparks
    for (let i = activeSparks.length - 1; i >= 0; i--) {
      const s = activeSparks[i];
      s.timer += dt;
      const prog = s.timer / s.maxTimer;
      if (prog >= 1) {
        sparkGroup.remove(s.mesh);
        activeSparks.splice(i, 1);
        continue;
      }
      s.mesh.position.x += s.mesh.userData.vx * dt;
      s.mesh.position.y += s.mesh.userData.vy * dt;
      s.mesh.userData.vy -= 3 * dt; // gravity on sparks
      s.mesh.material.opacity = (1 - prog) * 0.9;
      const sc = 1 - prog * 0.5;
      s.mesh.scale.set(sc, sc, 1);
    }

    // Spawn sparks from game.sparks queue
    if (game.sparks) {
      for (const sp of game.sparks) {
        spawnSpark(sp.x, sp.y - CONFIG.FLOOR_Y, sp.isBlock);
        // Audio feedback
        if (sp.isBlock) AUDIO.playBlockSpark();
      }
      game.sparks.length = 0;
    }

    renderer.render(scene, camera);
  }

  function getRenderer() { return renderer; }

  return { init, update, getRenderer };
})();
