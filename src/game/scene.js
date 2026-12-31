// PaRappa the Rapper 2.5D-in-3D Three.js Diorama Renderer for Shady Oaks, Orangevale CA
// Every character, tree, basket, landmark, disc stamp, spectator, and Star Ring uses our AI-generated art cutouts!

import * as THREE from 'three';

const ASSET_FILES = {
  golfer_idle: './assets/golfer_idle.png',
  golfer_aim: './assets/golfer_aim.png',
  golfer_windup: './assets/golfer_windup.png',
  golfer_throw: './assets/golfer_throw.png',
  golfer_forehand: './assets/golfer_forehand.png',
  golfer_putt: './assets/golfer_putt.png',
  golfer_victory: './assets/golfer_victory.png',
  golfer_bonk: './assets/golfer_bonk.png',
  disc_driver: './assets/disc_driver.png',
  disc_fairway: './assets/disc_fairway.png',
  disc_midrange: './assets/disc_midrange.png',
  disc_putter: './assets/disc_putter.png',
  tree_valley_oak: './assets/tree_valley_oak.png',
  tree_live_oak: './assets/tree_live_oak.png',
  tree_golden_oak: './assets/tree_golden_oak.png',
  prop_bush: './assets/prop_bush.png',
  prop_rocks: './assets/prop_rocks.png',
  prop_mando: './assets/prop_mando.png',
  prop_picnic: './assets/prop_picnic.png',
  prop_proshop: './assets/prop_proshop.png',
  prop_bridge: './assets/prop_bridge.png',
  basket_idle: './assets/basket_idle.png',
  basket_chains: './assets/basket_chains.png',
  spec_squirrel: './assets/spec_squirrel.png',
  spec_dog: './assets/spec_dog.png',
  spec_frog: './assets/spec_frog.png',
  spec_duck: './assets/spec_duck.png',
  fx_star_ring: './assets/fx_star_ring.png',
  tex_teepad: './assets/tex_teepad.png',
  tex_grass: './assets/tex_grass.jpg',
  tex_creek: './assets/tex_creek.jpg',
  tex_sky: './assets/tex_sky.jpg'
};

export class CourseScene {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x5ec6ff);
    this.scene.fog = new THREE.Fog(0x9be2ff, 125, 290);

    this.camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.2, 500);
    this.camPos = new THREE.Vector3(0, 4, -8);
    this.camLook = new THREE.Vector3(0, 2, 20);
    this.camTargetPos = new THREE.Vector3(0, 4, -8);
    this.camTargetLook = new THREE.Vector3(0, 2, 20);
    this.cameraShake = 0;

    // Warm sunlit Orangevale California daylight
    const hemi = new THREE.HemisphereLight(0xfffbe6, 0x99b86c, 1.35);
    this.scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff3cc, 1.05);
    sun.position.set(45, 75, -25);
    this.scene.add(sun);

    this.textures = {};
    this.holeGroup = new THREE.Group();
    this.scene.add(this.holeGroup);

    this.skyMesh = null;
    this.creekMat = null;
    this.golferGroup = null;
    this.golferMesh = null;
    this.golferPose = 'golfer_idle';
    this.golferFlipAnim = 0;
    this.golferHopBoost = 0;

    this.basketGroup = null;
    this.basketMeshes = [];
    this.basketWobble = 0;

    this.spectatorEntries = [];
    this.starRingEntries = [];
    this.billboardEntries = [];

    // Active flying 3D disc + ribbon trail + shadow
    this.discGroup = new THREE.Group();
    this.discMesh = null;
    this.discTopMat = null;
    this.discRimMat = null;
    this.discShadow = null;
    this.scene.add(this.discGroup);

    // Mario Tennis 3D ribbon trail
    this.trailPoints = [];
    this.trailMesh = null;
    this.trailColor = new THREE.Color(0x1cd4ff);
    this.trailRainbow = false;

    // Tiger Woods 3D Aiming Preview Arc & Landing Target
    this.previewLine = null;
    this.targetRing = null;

    // Burst particles (sparks, leaf puffs, water drops)
    this.particles = [];
    this.particleGroup = new THREE.Group();
    this.scene.add(this.particleGroup);

    this.time = 0;
    this.hole = null;

    window.addEventListener('resize', () => this.onResize());
  }

  async loadAssets() {
    const loader = new THREE.TextureLoader();
    const entries = Object.entries(ASSET_FILES);
    await Promise.all(
      entries.map(
        ([key, url]) =>
          new Promise((resolve) => {
            loader.load(
              url,
              (tex) => {
                tex.colorSpace = THREE.SRGBColorSpace;
                tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
                if (key === 'tex_grass' || key === 'tex_creek') {
                  tex.wrapS = THREE.RepeatWrapping;
                  tex.wrapT = THREE.RepeatWrapping;
                } else if (key === 'tex_sky') {
                  tex.wrapS = THREE.RepeatWrapping;
                  tex.wrapT = THREE.ClampToEdgeWrapping;
                }
                this.textures[key] = tex;
                resolve();
              },
              undefined,
              () => resolve()
            );
          })
      )
    );
    this.buildSkybox();
    this.buildDiscEntity();
    this.buildPreviewHelpers();
  }

  buildSkybox() {
    const skyTex = this.textures.tex_sky;
    if (skyTex) {
      skyTex.repeat.set(2, 1);
    }
    const skyGeo = new THREE.CylinderGeometry(230, 230, 145, 40, 1, true);
    const skyMat = new THREE.MeshBasicMaterial({
      map: skyTex,
      side: THREE.BackSide,
      fog: false
    });
    this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
    this.skyMesh.position.y = 44;
    this.scene.add(this.skyMesh);

    // Top azure cap so looking straight up stays bright cartoon blue
    const capGeo = new THREE.CircleGeometry(235, 32);
    const capMat = new THREE.MeshBasicMaterial({ color: 0x2ba9ff, side: THREE.DoubleSide, fog: false });
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.rotation.x = Math.PI / 2;
    cap.position.y = 114;
    this.scene.add(cap);
  }

  buildDiscEntity() {
    // Thin beveled 3D disc with AI-generated custom disc stamp on top!
    const topGeo = new THREE.CircleGeometry(0.24, 24);
    topGeo.rotateX(-Math.PI / 2);
    this.discTopMat = new THREE.MeshBasicMaterial({
      map: this.textures.disc_driver,
      transparent: true,
      alphaTest: 0.2,
      side: THREE.DoubleSide
    });
    const topMesh = new THREE.Mesh(topGeo, this.discTopMat);
    topMesh.position.y = 0.025;

    const rimGeo = new THREE.CylinderGeometry(0.24, 0.21, 0.045, 24, 1, true);
    this.discRimMat = new THREE.MeshBasicMaterial({ color: 0xff6b2c, side: THREE.DoubleSide });
    const rimMesh = new THREE.Mesh(rimGeo, this.discRimMat);

    // Crisp black PaRappa outline ring around disc!
    const outlineGeo = new THREE.RingGeometry(0.23, 0.265, 28);
    outlineGeo.rotateX(-Math.PI / 2);
    const outlineMat = new THREE.MeshBasicMaterial({ color: 0x1b1726, side: THREE.DoubleSide });
    const outlineMesh = new THREE.Mesh(outlineGeo, outlineMat);
    outlineMesh.position.y = 0.022;

    this.discMesh = new THREE.Group();
    this.discMesh.add(topMesh, rimMesh, outlineMesh);
    this.discMesh.scale.setScalar(1.45); // Slight arcade exaggeration so disc pops clearly in 3D!
    this.discGroup.add(this.discMesh);
    this.discGroup.visible = false;

    // Ground shadow oval under flying disc
    const shGeo = new THREE.CircleGeometry(0.42, 18);
    shGeo.rotateX(-Math.PI / 2);
    const shMat = new THREE.MeshBasicMaterial({ color: 0x1b1726, transparent: true, opacity: 0.38, depthWrite: false });
    this.discShadow = new THREE.Mesh(shGeo, shMat);
    this.discShadow.visible = false;
    this.scene.add(this.discShadow);
  }

  buildPreviewHelpers() {
    // Glowing Mario Tennis / Tiger Woods flight trajectory ribbon
    const maxPts = 120;
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(maxPts * 3), 3));
    const mat = new THREE.LineDashedMaterial({
      color: 0xffe44d,
      dashSize: 1.2,
      gapSize: 0.7,
      linewidth: 2,
      transparent: true,
      opacity: 0.92
    });
    this.previewLine = new THREE.Line(geom, mat);
    this.previewLine.frustumCulled = false;
    this.scene.add(this.previewLine);

    // Pulsing comic landing target ring
    const ringGroup = new THREE.Group();
    const outer = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.55, 28),
      new THREE.MeshBasicMaterial({ color: 0x1b1726, side: THREE.DoubleSide })
    );
    outer.rotation.x = -Math.PI / 2;
    const inner = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.2, 28),
      new THREE.MeshBasicMaterial({ color: 0xffe44d, side: THREE.DoubleSide })
    );
    inner.rotation.x = -Math.PI / 2;
    inner.position.y = 0.02;
    ringGroup.add(outer, inner);
    this.targetRing = ringGroup;
    this.scene.add(this.targetRing);
  }

  // Helper: create a crisp PaRappa paper-cutout upright mesh with oval ground shadow
  createCutout(texKey, heightM, crossed = false) {
    const tex = this.textures[texKey];
    const aspect = tex && tex.image ? tex.image.width / tex.image.height : 1;
    const widthM = heightM * aspect;

    const group = new THREE.Group();
    const mat = new THREE.MeshLambertMaterial({
      map: tex,
      transparent: true,
      alphaTest: 0.42,
      side: THREE.DoubleSide
    });
    const geo = new THREE.PlaneGeometry(widthM, heightM);
    geo.translate(0, heightM / 2, 0);

    const p1 = new THREE.Mesh(geo, mat);
    group.add(p1);

    if (crossed) {
      // Crossed paper diorama planes give lush 3D volume from every camera angle!
      const p2 = new THREE.Mesh(geo, mat);
      p2.rotation.y = Math.PI / 2.2;
      group.add(p2);
    }

    // Crisp cartoon oval paper-stand shadow on ground
    const shGeo = new THREE.CircleGeometry(Math.max(0.65, widthM * 0.34), 16);
    shGeo.rotateX(-Math.PI / 2);
    const shMat = new THREE.MeshBasicMaterial({
      color: 0x1c2618,
      transparent: true,
      opacity: 0.28,
      depthWrite: false
    });
    const sh = new THREE.Mesh(shGeo, shMat);
    sh.position.y = 0.05;
    group.add(sh);

    return { group, mesh: p1, mat, widthM, heightM };
  }

  buildHole(hole) {
    this.hole = hole;
    // Clear previous hole group
    while (this.holeGroup.children.length > 0) {
      const child = this.holeGroup.children.pop();
      this.holeGroup.remove(child);
    }
    this.spectatorEntries = [];
    this.starRingEntries = [];
    this.billboardEntries = [];
    this.basketMeshes = [];
    this.clearTrail();

    // 1. Displaced 3D Illustrated Shady Oaks Terrain
    const spanX = 140;
    const spanZ = hole.lengthM + 100;
    const segX = 64;
    const segZ = 84;
    const terrGeo = new THREE.PlaneGeometry(spanX, spanZ, segX, segZ);
    terrGeo.rotateX(-Math.PI / 2);

    const pos = terrGeo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const zOffset = hole.lengthM * 0.5 + 10;

    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i);
      const wz = pos.getZ(i) + zOffset;
      pos.setZ(i, wz);
      const wy = hole.getHeight(wx, wz);
      pos.setY(i, wy);

      // Subtle vertex tinting: brighter warm sunlight on fairway center, richer shade in oak woods, sandy creek bank!
      const distFairway = Math.abs(wx - hole.fairwayCenterX(Math.max(0, Math.min(hole.lengthM, wz))));
      let r = 1.0, g = 1.0, b = 0.96;
      if (distFairway > 12) {
        const shade = Math.min(0.22, (distFairway - 12) * 0.012);
        r -= shade * 0.9;
        g -= shade * 0.55;
        b -= shade * 0.4;
      }
      // Subtle OB tint beyond fences/sidewalks
      if ((hole.obRightX && wx < -hole.obRightX) || (hole.obLeftX && wx > Math.abs(hole.obLeftX))) {
        r = 0.85; g = 0.82; b = 0.78;
      }
      colors[i * 3] = r;
      colors[i * 3 + 1] = g;
      colors[i * 3 + 2] = b;
    }
    terrGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrGeo.computeVertexNormals();

    const grassTex = this.textures.tex_grass;
    if (grassTex) {
      grassTex.repeat.set(16, Math.round(spanZ / 9));
    }
    const terrMat = new THREE.MeshLambertMaterial({
      map: grassTex,
      vertexColors: true
    });
    const terrain = new THREE.Mesh(terrGeo, terrMat);
    this.holeGroup.add(terrain);

    // 2. Illustrated Concrete Tee Pad (tex_teepad.png)
    const teeY = hole.getHeight(hole.tee.x, hole.tee.z) + 0.08;
    const teePad = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 4.4),
      new THREE.MeshLambertMaterial({
        map: this.textures.tex_teepad,
        transparent: true,
        alphaTest: 0.25
      })
    );
    teePad.rotation.x = -Math.PI / 2;
    teePad.rotation.z = Math.PI; // Orange arrow points forward (+Z)
    teePad.position.set(hole.tee.x, teeY, hole.tee.z + 0.4);
    this.holeGroup.add(teePad);

    // 3. Sparkling Creek Water Ribbon + Rustic Wooden Footbridge
    if (hole.creek) {
      const c = hole.creek;
      const creekGeo = new THREE.PlaneGeometry(130, c.width, 1, 1);
      creekGeo.rotateX(-Math.PI / 2);
      const creekTex = this.textures.tex_creek.clone();
      creekTex.needsUpdate = true;
      creekTex.wrapS = THREE.RepeatWrapping;
      creekTex.wrapT = THREE.RepeatWrapping;
      creekTex.repeat.set(16, 1.4);
      this.creekMat = new THREE.MeshBasicMaterial({ map: creekTex });
      const creekMesh = new THREE.Mesh(creekGeo, this.creekMat);
      const baseWaterY = hole.getHeight(0, c.zCenter) + 0.42;
      creekMesh.position.set(0, baseWaterY, c.zCenter);
      creekMesh.rotation.y = -(c.angle || 0);
      this.holeGroup.add(creekMesh);

      if (c.hasBridge) {
        const bx = hole.fairwayCenterX(c.zCenter);
        const by = baseWaterY - 0.12;
        // Wide plank walkway over the creek plus prominent arched wooden bridge cutout facing the fairway
        const deck = new THREE.Mesh(
          new THREE.BoxGeometry(4.4, 0.22, c.width + 2.4),
          new THREE.MeshLambertMaterial({ color: 0xb8773c })
        );
        deck.position.set(bx, by + 0.35, c.zCenter);
        this.holeGroup.add(deck);

        const bridgeArch = this.createCutout('prop_bridge', 3.4, false);
        bridgeArch.group.position.set(bx, by - 0.05, c.zCenter);
        bridgeArch.group.rotation.y = 0.22;
        this.holeGroup.add(bridgeArch.group);
      }
    } else {
      this.creekMat = null;
    }

    // 4. OB Line Pink Whiskers / Stakes (authentic Shady Oaks tournament OB markers!)
    const addOBLine = (xPos) => {
      const pts = [];
      for (let z = -10; z <= hole.lengthM + 20; z += 4) {
        const y = hole.getHeight(xPos, z) + 0.15;
        pts.push(new THREE.Vector3(xPos, y, z));
        // Pink OB whisker post every 12m
        if ((Math.round(z) + 10) % 12 === 0) {
          const post = new THREE.Mesh(
            new THREE.CylinderGeometry(0.06, 0.06, 0.85, 6),
            new THREE.MeshBasicMaterial({ color: 0xff3b9a })
          );
          post.position.set(xPos, y + 0.35, z);
          this.holeGroup.add(post);
        }
      }
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color: 0xff3b9a })
      );
      this.holeGroup.add(line);
    };
    if (hole.obRightX) addOBLine(-hole.obRightX);
    if (hole.obLeftX) addOBLine(Math.abs(hole.obLeftX));

    // 5. Shady Oaks Trees (Pure PaRappa Paper-Cutout Oak Billboards — crisp from every angle!)
    for (const tr of hole.trees) {
      const cut = this.createCutout(tr.type, tr.scale, false);
      cut.group.position.set(tr.x, hole.getHeight(tr.x, tr.z) - 0.15, tr.z);
      this.holeGroup.add(cut.group);
      this.billboardEntries.push(cut.group);
    }

    // 6. Bushes, Boulders, Picnic Tables, Pro Shop & Mando Sign
    for (const pr of hole.props) {
      const cut = this.createCutout(pr.type, pr.scale, false);
      cut.group.position.set(pr.x, hole.getHeight(pr.x, pr.z) - 0.06, pr.z);
      this.holeGroup.add(cut.group);
      this.billboardEntries.push(cut.group);
    }

    if (hole.proShop) {
      const shop = this.createCutout('prop_proshop', 6.4, false);
      shop.group.position.set(hole.proShop.x, hole.getHeight(hole.proShop.x, hole.proShop.z) - 0.1, hole.proShop.z);
      this.holeGroup.add(shop.group);
      this.billboardEntries.push(shop.group);
    }

    if (hole.picnic) {
      for (const pic of hole.picnic) {
        const pCut = this.createCutout('prop_picnic', 2.4, false);
        pCut.group.position.set(pic.x, hole.getHeight(pic.x, pic.z) - 0.05, pic.z);
        this.holeGroup.add(pCut.group);
        this.billboardEntries.push(pCut.group);
      }
    }

    if (hole.mando) {
      const mCut = this.createCutout('prop_mando', 3.6, false);
      mCut.group.position.set(hole.mando.x, hole.getHeight(hole.mando.x, hole.mando.z) - 0.05, hole.mando.z);
      // Flip X so arrow points toward screen-right (-X when camera looks +Z)
      mCut.group.scale.x = -1;
      this.holeGroup.add(mCut.group);
    }

    // 7. Mach-X Disc Golf Basket Paper-Cutout + Putting Circle
    const by = hole.getHeight(hole.basket.x, hole.basket.z);
    const bCut = this.createCutout('basket_idle', 2.45, false);
    bCut.group.position.set(hole.basket.x, by, hole.basket.z);
    this.basketGroup = bCut.group;
    this.basketMeshes = bCut.group.children.filter((c) => c.geometry.type === 'PlaneGeometry');
    this.holeGroup.add(bCut.group);
    this.billboardEntries.push(bCut.group);

    // Subtle 10m Circle-1 putting ring painted on the green
    const c1Geo = new THREE.RingGeometry(9.8, 10.05, 48);
    c1Geo.rotateX(-Math.PI / 2);
    const c1Mat = new THREE.MeshBasicMaterial({ color: 0xfff3a8, transparent: true, opacity: 0.45, side: THREE.DoubleSide });
    const c1 = new THREE.Mesh(c1Geo, c1Mat);
    c1.position.set(hole.basket.x, by + 0.09, hole.basket.z);
    this.holeGroup.add(c1);

    // 8. Cheering Cartoon Park Spectators
    for (const sp of hole.spectators) {
      const sCut = this.createCutout(sp.type, sp.scale, false);
      const sy = hole.getHeight(sp.x, sp.z);
      sCut.group.position.set(sp.x, sy, sp.z);
      this.holeGroup.add(sCut.group);
      this.spectatorEntries.push({ group: sCut.group, baseY: sy, phase: sp.phase, cheerBoost: 0 });
      this.billboardEntries.push(sCut.group);
    }

    // 9. Floating Arcade Star Rings!
    for (const sr of hole.starRings) {
      const rCut = this.createCutout('fx_star_ring', 3.4, false);
      // Remove ground shadow from floating ring
      rCut.group.children.forEach((ch) => {
        if (ch.geometry && ch.geometry.type === 'CircleGeometry') ch.visible = false;
      });
      rCut.group.position.set(sr.x, sr.y - 1.7, sr.z);
      this.holeGroup.add(rCut.group);
      this.starRingEntries.push({ group: rCut.group, data: sr, baseY: sr.y - 1.7 });
      this.billboardEntries.push(rCut.group);
    }

    // 10. PaRappa Paper-Cutout Main Golfer Character!
    const gCut = this.createCutout('golfer_idle', 2.25, false);
    this.golferGroup = gCut.group;
    this.golferMesh = gCut.mesh;
    this.golferGroup.position.set(hole.tee.x, teeY, hole.tee.z);
    this.holeGroup.add(this.golferGroup);

    // Center skybox around hole midpoint
    if (this.skyMesh) {
      this.skyMesh.position.z = hole.lengthM * 0.45;
    }
  }

  setGolferPosition(x, z) {
    if (!this.golferGroup || !this.hole) return;
    const y = this.hole.getHeight(x, z);
    this.golferGroup.position.set(x, y, z);
  }

  setGolferPose(poseKey, triggerFlip = false) {
    if (!this.golferMesh || !this.textures[poseKey]) return;
    if (this.golferPose !== poseKey || triggerFlip) {
      this.golferPose = poseKey;
      const tex = this.textures[poseKey];
      this.golferMesh.material.map = tex;
      this.golferMesh.material.needsUpdate = true;
      // Preserve crisp aspect ratio per pose!
      const aspect = tex.image ? tex.image.width / tex.image.height : 0.7;
      const h = 2.25;
      this.golferMesh.geometry.dispose();
      const geo = new THREE.PlaneGeometry(h * aspect, h);
      geo.translate(0, h / 2, 0);
      this.golferMesh.geometry = geo;
      if (triggerFlip) {
        this.golferFlipAnim = 1.0;
      }
    }
  }

  setBasketChainsActive(active) {
    const tex = active ? this.textures.basket_chains : this.textures.basket_idle;
    if (!tex) return;
    const aspect = tex.image ? tex.image.width / tex.image.height : 0.7;
    const h = active ? 2.65 : 2.35;
    for (const m of this.basketMeshes) {
      m.material.map = tex;
      m.material.needsUpdate = true;
      m.geometry.dispose();
      const geo = new THREE.PlaneGeometry(h * aspect, h);
      geo.translate(0, h / 2, 0);
      m.geometry = geo;
    }
    if (active) {
      this.basketWobble = 1.0;
      this.triggerSpectatorCheer();
    }
  }

  triggerSpectatorCheer() {
    for (const sp of this.spectatorEntries) {
      sp.cheerBoost = 1.6;
    }
  }

  setDiscVisual(disc) {
    const texKey = `disc_${disc.id}`;
    if (this.discTopMat && this.textures[texKey]) {
      this.discTopMat.map = this.textures[texKey];
      this.discTopMat.needsUpdate = true;
    }
    if (this.discRimMat) {
      this.discRimMat.color.setHex(disc.rimColor);
    }
  }

  updatePreview(points, landing, styleColorHex, visible) {
    this.previewLine.visible = visible;
    this.targetRing.visible = visible;
    if (!visible || !points || points.length < 2) return;

    const posAttr = this.previewLine.geometry.attributes.position;
    const count = Math.min(points.length, posAttr.count);
    for (let i = 0; i < count; i++) {
      posAttr.setXYZ(i, points[i].x, points[i].y, points[i].z);
    }
    posAttr.needsUpdate = true;
    this.previewLine.geometry.setDrawRange(0, count);
    this.previewLine.computeLineDistances();
    this.previewLine.material.color.setHex(styleColorHex);

    this.targetRing.position.set(landing.x, landing.y + 0.05, landing.z);
    this.targetRing.children[1].material.color.setHex(styleColorHex);
  }

  startTrail(colorHex, rainbow = false) {
    this.clearTrail();
    this.trailColor.setHex(colorHex);
    this.trailRainbow = rainbow;
  }

  clearTrail() {
    this.trailPoints = [];
    if (this.trailMesh) {
      this.scene.remove(this.trailMesh);
      this.trailMesh.geometry.dispose();
      this.trailMesh.material.dispose();
      this.trailMesh = null;
    }
  }

  pushTrailPoint(x, y, z) {
    this.trailPoints.push(new THREE.Vector3(x, y, z));
    if (this.trailPoints.length > 52) this.trailPoints.shift();
    if (this.trailPoints.length < 2) return;

    const n = this.trailPoints.length;
    const positions = new Float32Array(n * 2 * 3);
    const colors = new Float32Array(n * 2 * 3);
    const indices = [];

    for (let i = 0; i < n; i++) {
      const p = this.trailPoints[i];
      const frac = i / (n - 1);
      const halfW = (this.trailRainbow ? 0.34 : 0.22) * frac;

      positions[i * 6] = p.x - halfW;
      positions[i * 6 + 1] = p.y;
      positions[i * 6 + 2] = p.z;
      positions[i * 6 + 3] = p.x + halfW;
      positions[i * 6 + 4] = p.y;
      positions[i * 6 + 5] = p.z;

      const c = this.trailRainbow
        ? new THREE.Color().setHSL((this.time * 1.8 + frac * 1.2) % 1, 1.0, 0.56)
        : this.trailColor;

      for (let v = 0; v < 2; v++) {
        colors[(i * 2 + v) * 3] = c.r;
        colors[(i * 2 + v) * 3 + 1] = c.g;
        colors[(i * 2 + v) * 3 + 2] = c.b;
      }

      if (i < n - 1) {
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }

    if (this.trailMesh) {
      this.scene.remove(this.trailMesh);
      this.trailMesh.geometry.dispose();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setIndex(indices);
    const mat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: this.trailRainbow ? 0.88 : 0.72,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    this.trailMesh = new THREE.Mesh(geo, mat);
    this.scene.add(this.trailMesh);
  }

  spawnBurst(x, y, z, colorHex, count = 18) {
    const geo = new THREE.PlaneGeometry(0.32, 0.32);
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, transparent: true });
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      const ang = Math.random() * Math.PI * 2;
      const spd = 2.5 + Math.random() * 6.5;
      this.particleGroup.add(m);
      this.particles.push({
        mesh: m,
        vx: Math.cos(ang) * spd,
        vy: 2.5 + Math.random() * 5.0,
        vz: Math.sin(ang) * spd,
        life: 0.55 + Math.random() * 0.4
      });
    }
  }

  updateDiscTransform(state) {
    if (!state) {
      this.discGroup.visible = false;
      this.discShadow.visible = false;
      return;
    }
    this.discGroup.visible = true;
    this.discGroup.position.set(state.x, state.y, state.z);
    const yaw = Math.atan2(state.vx, state.vz);
    this.discGroup.rotation.set(0, yaw, state.roll);
    this.discMesh.rotation.y = state.spinVisual;

    if (this.hole) {
      const gy = this.hole.getHeight(state.x, state.z) + 0.08;
      this.discShadow.visible = true;
      this.discShadow.position.set(state.x, gy, state.z);
      const alt = Math.max(0, state.y - gy);
      const s = Math.max(0.45, 1.15 - alt * 0.05);
      this.discShadow.scale.setScalar(s);
    }
  }

  setCameraTarget(pos, look, snap = false) {
    this.camTargetPos.copy(pos);
    this.camTargetLook.copy(look);
    if (snap) {
      this.camPos.copy(pos);
      this.camLook.copy(look);
    }
  }

  addShake(amount) {
    this.cameraShake = Math.max(this.cameraShake, amount);
  }

  render(dt) {
    this.time += dt;

    // Smooth camera chase + impact shake
    const lerpSpeed = Math.min(1, dt * 6.5);
    this.camPos.lerp(this.camTargetPos, lerpSpeed);
    this.camLook.lerp(this.camTargetLook, lerpSpeed);

    let sx = 0, sy = 0;
    if (this.cameraShake > 0.01) {
      sx = (Math.random() - 0.5) * this.cameraShake;
      sy = (Math.random() - 0.5) * this.cameraShake;
      this.cameraShake *= Math.pow(0.02, dt);
    }

    this.camera.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z);
    this.camera.lookAt(this.camLook);

    // Animated creek ripples
    if (this.creekMat && this.creekMat.map) {
      this.creekMat.map.offset.x = (this.time * 0.28) % 1;
    }

    // PaRappa rhythmic beat bounce + crisp paper-card flip animation on golfer!
    if (this.golferGroup) {
      const beat = Math.abs(Math.sin(this.time * Math.PI * (112 / 60)));
      const jump = this.golferPose === 'golfer_victory' ? Math.abs(Math.sin(this.time * 8.5)) * 0.65 : beat * 0.07;
      this.golferMesh.position.y = jump;
      const squashY = 1 + (this.golferPose === 'golfer_victory' ? 0.06 : beat * 0.035);
      let flipX = 1;
      if (this.golferFlipAnim > 0) {
        this.golferFlipAnim = Math.max(0, this.golferFlipAnim - dt * 6.5);
        // Snappy paper-cutout flip!
        flipX = Math.max(0.08, Math.abs(Math.cos(this.golferFlipAnim * Math.PI)));
      }
      this.golferMesh.scale.set(flipX, squashY, 1);

      // Keep golfer billboarded toward camera horizontally (classic PaRappa paper cutout!)
      const dx = this.camera.position.x - this.golferGroup.position.x;
      const dz = this.camera.position.z - this.golferGroup.position.z;
      this.golferGroup.rotation.y = Math.atan2(dx, dz);
    }

    // Billboard spectators, bushes & star rings toward camera
    for (const grp of this.billboardEntries) {
      const dx = this.camera.position.x - grp.position.x;
      const dz = this.camera.position.z - grp.position.z;
      grp.rotation.y = Math.atan2(dx, dz);
    }

    // Spectators hop on the 112 BPM PaRappa groove!
    for (const sp of this.spectatorEntries) {
      if (sp.cheerBoost > 0) sp.cheerBoost = Math.max(0, sp.cheerBoost - dt * 0.9);
      const amp = 0.09 + sp.cheerBoost * 0.35;
      const freq = sp.cheerBoost > 0 ? 10 : Math.PI * (112 / 60);
      sp.group.position.y = sp.baseY + Math.abs(Math.sin(this.time * freq + sp.phase)) * amp;
    }

    // Floating Star Rings bob & pulse
    for (const sr of this.starRingEntries) {
      sr.group.visible = !sr.data.collected;
      if (!sr.data.collected) {
        sr.group.position.y = sr.baseY + Math.sin(this.time * 3.0 + sr.data.z) * 0.32;
        const pulse = 1 + Math.sin(this.time * 5.0) * 0.06;
        sr.group.scale.setScalar(pulse);
      }
    }

    // Basket wobble when chains catch!
    if (this.basketGroup && this.basketWobble > 0) {
      this.basketWobble = Math.max(0, this.basketWobble - dt * 1.4);
      this.basketGroup.rotation.z = Math.sin(this.time * 34) * 0.14 * this.basketWobble;
    } else if (this.basketGroup) {
      this.basketGroup.rotation.z = 0;
    }

    // Pulsing target ring
    if (this.targetRing && this.targetRing.visible) {
      const s = 1 + Math.sin(this.time * 5.5) * 0.12;
      this.targetRing.scale.set(s, 1, s);
    }

    // Burst particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particleGroup.remove(p.mesh);
        p.mesh.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= 12 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.z += dt * 8;
      p.mesh.material.opacity = Math.min(1, p.life * 2);
    }

    this.renderer.render(this.scene, this.camera);
  }

  onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }
}
