/*
  KOSAN 7 (Phaser 4 + Arcade Physics).
  - Scene "kosan": peta, fisika tabrakan, karakter, hantu, cahaya, efek.
  - Aturan murni ada di rules.js, visual peta di tiles.js, gambar karakter di art.js (dipakai layar utama).
  - HUD, menu, dan jeda tetap HTML (index.html) supaya tulisannya tajam.
*/
(function () {
  "use strict";

  const MAP = window.KOSAN_MAP;
  const AU = window.KosanAudio;
  const TI = window.KosanTiles;
  const { clamp, fmtTime, bfs, isSolidChar, hash } = window.KosanRules;
  const $ = (s) => document.querySelector(s);

  const T = 48;                      // ukuran satu petak (px dunia)
  const GW = 1280, GH = 720;         // resolusi game (Scale.FIT menyesuaikan ke layar)
  const ZOOM = GW / (15 * T);        // layar memuat sekitar 15 petak lebar
  const COLS = MAP.rows[0].length, ROWS = MAP.rows.length;
  const BEST_KEY = "kosan7.best";
  const CHARGE_TIME = 3.5, DRAIN = 1.2;
  const WALK = 3.4, SPRINT = 5.2;    // petak per detik
  const STAMINA_DRAIN = 26, STAMINA_REGEN = 16;
  const NOISE_WALK = 3.2, NOISE_SPRINT = 5.0; // jarak (petak) sosok bisa mendengar
  const PLAYER_H = 1.35 * T, GHOST_H = 1.7 * T;
  const PL_SCALE = PLAYER_H / 760, GH_SCALE = GHOST_H / 900;
  const SECOND_HOME = { x: 16.5, y: 13.5 };
  const NOTE_TEXT = [
    "Ibu kos: \"Kamar nomor tujuh tidak pernah disewakan. Jangan pernah membukanya.\"",
    "Coretan di balik pintu: \"Jangan nyalakan senter di lorong. Dia suka cahaya.\"",
    "Catatan di dinding: \"Sakelar utama ada di lobi. Jangan berlari. Dia mendengar langkah.\""
  ];
  const ROOMS = [
    { x0: 1, x1: 5, y0: 1, y1: 5 }, { x0: 7, x1: 11, y0: 1, y1: 5 },
    { x0: 13, x1: 17, y0: 1, y1: 5 }, { x0: 19, x1: 23, y0: 1, y1: 5 },
    { x0: 1, x1: 5, y0: 11, y1: 15 }, { x0: 7, x1: 11, y0: 11, y1: 15 },
    { x0: 13, x1: 17, y0: 11, y1: 15 }, { x0: 19, x1: 26, y0: 11, y1: 15 }
  ];
  const LOBBY_LIGHTS = [[21.5, 12.5], [24.5, 13.5]];

  const keys = {};
  const SETTINGS = () => (window.KosanSettings ? window.KosanSettings.get() : { shake: true });
  let scene = null;        // scene aktif, diisi saat create()
  let pendingStart = false;
  let endTimer = null;

  class KosanScene extends Phaser.Scene {
    constructor() {
      super("kosan");
    }

    preload() {
      const sheet = (key, url, fw) => this.load.spritesheet(key, url, { frameWidth: fw, frameHeight: key.startsWith("ghost") ? 900 : 760 });
      sheet("char_idle", "assets/img/char_idle.jpg", 684);
      sheet("char_walk", "assets/img/char_walk.jpg", 684);
      sheet("char_run", "assets/img/char_run.jpg", 684);
      sheet("char_crouch", "assets/img/char_crouch.jpg", 684);
      sheet("ghost_idle", "assets/img/ghost_idle.webp", 360);
      sheet("ghost_chase", "assets/img/ghost_chase.webp", 360);
    }

    create() {
      scene = this;
      TI.buildIcons(this, T);
      TI.buildMap(this, MAP.rows, T);
      TI.makeTex(this, "vignette", GW, GH, (c) => {
        c.fillStyle = TI.radial(c, GW / 2, GH / 2, Math.min(GW, GH) * 0.42, [[0, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,.88)"]]);
        c.fillRect(0, 0, GW, GH);
      });
      TI.makeTex(this, "dark", GW, GH, () => {});
      this.makeAnims();

      this.physics.world.setBounds(0, 0, COLS * T, ROWS * T);
      this.parseMap();
      this.add.image(0, 0, "bgmap").setOrigin(0, 0).setDepth(0);

      this.resetState();
      this.makeWalls();
      this.makeItems();
      this.makePlayer();
      this.ghosts = [this.makeGhost(this.homeSpawn)];
      this.makeFx();

      const cam = this.cameras.main;
      cam.setBounds(0, 0, COLS * T, ROWS * T);
      cam.setZoom(ZOOM);
      cam.startFollow(this.ps, true, 0.12, 0.12);
      cam.setBackgroundColor("#050408");

      this.mode = pendingStart ? "play" : "menu";
      pendingStart = false;
      this.msg("");
    }

    makeAnims() {
      const A = this.anims;
      const mk = (key, sheetKey, n, rate, repeat = -1) => {
        if (A.exists(key)) return;
        A.create({ key, frames: A.generateFrameNumbers(sheetKey, { start: 0, end: n - 1 }), frameRate: rate, repeat });
      };
      mk("p-idle", "char_idle", 6, 3);
      mk("p-walk", "char_walk", 8, 11);
      mk("p-run", "char_run", 6, 13);
      mk("p-crouch", "char_crouch", 6, 3);
      mk("g-idle", "ghost_idle", 8, 4);
      mk("g-chase", "ghost_chase", 8, 11);
    }

    /* ---------- PETA & ENTITAS ---------- */

    parseMap() {
      this.grid = []; this.items = []; this.cabinets = [];
      this.spawn = null; this.homeSpawn = null;
      MAP.rows.forEach((row, y) => {
        const line = [];
        for (let x = 0; x < row.length; x++) {
          let c = row[x];
          if ("NBKXS".includes(c)) {
            const type = { N: "note", B: "battery", K: "breaker", X: "exit", S: "charger" }[c];
            this.items.push({ type, x: x + 0.5, y: y + 0.5, taken: false, sprite: null, glow: null });
            if (c === "N" || c === "B") c = ".";
          }
          if (c === "C") this.cabinets.push({ x: x + 0.5, y: y + 0.5, sprite: null });
          if (c === "P") { this.spawn = { x: x + 0.5, y: y + 0.5 }; c = "."; }
          if (c === "G") { this.homeSpawn = { x: x + 0.5, y: y + 0.5 }; c = "."; }
          line.push(c);
        }
        this.grid.push(line);
      });
      if (!this.spawn) this.spawn = { x: 1.5, y: 8.5 };
      if (!this.homeSpawn) this.homeSpawn = { x: 21.5, y: 4.5 };
    }

    makeWalls() {
      this.walls = this.physics.add.staticGroup();
      this.exitBody = null;
      for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
          const c = this.grid[y][x];
          if (!isSolidChar(c)) continue;
          const b = this.walls.create((x + 0.5) * T, (y + 0.5) * T, "px");
          b.setDisplaySize(T, T);
          b.refreshBody();
          b.setVisible(false);
          if (c === "X") this.exitBody = b;
        }
      }
    }

    makeItems() {
      const iconKey = { note: "note", battery: "battery", charger: "charger", breaker: "breakerOff" };
      this.items.forEach((it) => {
        const px = it.x * T, py = it.y * T;
        if (it.type === "exit") return;
        const spr = this.add.image(px, py, iconKey[it.type] || "note").setDepth(py / 20);
        it.sprite = spr;
        if (it.type === "charger") {
          it.glow = this.add.image(px, py, "glow").setScale(T * 1.6 / 128).setBlendMode(Phaser.BlendModes.ADD)
            .setTint(0x3ddc97).setAlpha(0).setDepth(py / 20 - 0.01);
        }
        this.tweens.add({ targets: spr, y: py - 3, duration: 900 + Math.random() * 400, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
      });
      this.cabinets.forEach((c) => {
        c.sprite = this.add.image(c.x * T, c.y * T, "cabinet").setDepth(c.y * T / 20);
      });
      this.lobbyLights = LOBBY_LIGHTS.map(([x, y]) =>
        this.add.image(x * T, y * T, "glow").setScale(T * 6.4 / 128).setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0xffc878).setAlpha(0).setDepth(0.5));
    }

    makeFx() {
      this.darkTex = this.textures.get("dark");
      this.darkImg = this.add.image(0, 0, "dark").setOrigin(0, 0).setScrollFactor(0).setDepth(100);
      this.redRect = this.add.rectangle(0, 0, GW, GH, 0xd7263d).setOrigin(0, 0).setScrollFactor(0).setDepth(105).setAlpha(0);
      this.grain = this.add.tileSprite(0, 0, GW, GH, "grain").setOrigin(0, 0).setScrollFactor(0).setDepth(111).setAlpha(0.07);
      this.add.image(0, 0, "vignette").setOrigin(0, 0).setScrollFactor(0).setDepth(110);
      this.dustG = this.add.graphics().setScrollFactor(0).setDepth(50);
      this.dust = Array.from({ length: 48 }, () => ({
        x: Math.random() * GW, y: Math.random() * GH, s: Math.random() * 0.6 + 0.2, p: Math.random() * 6
      }));
    }

    makePlayer() {
      const sp = this.spawn;
      this.pz = this.add.zone(sp.x * T, sp.y * T, T * 0.46, T * 0.34);
      this.physics.add.existing(this.pz);
      this.pz.body.setCollideWorldBounds(true);
      this.physics.add.collider(this.pz, this.walls);
      this.pShadow = this.add.image(sp.x * T, sp.y * T, "shadow").setDisplaySize(T * 0.9, T * 0.36).setAlpha(0.55);
      this.ps = this.add.sprite(sp.x * T, sp.y * T, "char_idle", 0).setScale(PL_SCALE).setBlendMode(Phaser.BlendModes.SCREEN);
      this.ps.anims.play("p-idle");
    }

    makeGhost(home) {
      const z = this.add.zone(home.x * T, home.y * T, T * 0.5, T * 0.4);
      this.physics.add.existing(z);
      z.body.setCollideWorldBounds(true);
      this.physics.add.collider(z, this.walls);
      const shadow = this.add.image(z.x, z.y, "shadow").setDisplaySize(T * 1.1, T * 0.5).setAlpha(0.6);
      const red = this.add.image(z.x, z.y, "redglow").setScale(T * 4 / 128).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
      const spr = this.add.sprite(z.x, z.y, "ghost_idle", 0).setScale(GH_SCALE);
      spr.anims.play("g-idle");
      return {
        zone: z, sprite: spr, shadow, red, home: { x: home.x, y: home.y },
        state: "sleep", sleepT: 4 + Math.random() * 6, path: [], pathT: 0, lost: 0, idleT: 0,
        t: Math.random() * 10, stuckT: 0
      };
    }

    /* ---------- STATE ---------- */

    resetState() {
      for (const k of Object.keys(keys)) delete keys[k];
      this.elapsed = 0; this.notes = 0; this.breakerOn = false; this.secondGhost = false;
      this.charging = null; this.msgT = 0; this.redT = 0; this.scareT = 0; this.scareGhost = null;
      this.flickerT = 0; this.creakT = 8; this.whisperT = 4; this.ambT = 14; this.heartT = 0;
      this.stepT = 0; this.animT = 0; this.uiT = 0; this.hintText = "";
      this.stick = { x: 0, y: 0 };
      this.p = {
        flash: true, battery: 100, hidden: false, moving: false, sprinting: false,
        stamina: 100, facing: { x: 0, y: 1 }, walkPhase: 0
      };
      this.mode = "menu";
      $("#veil").hidden = true;
      if (endTimer) { clearTimeout(endTimer); endTimer = null; }
      this.msg("");
    }

    /* ---------- TABRAKAN & SOSOK ---------- */

    tileAt(x, y) {
      const row = this.grid[Math.floor(y)];
      return row ? (row[Math.floor(x)] || "#") : "#";
    }

    los(ax, ay, bx, by) {
      const d = Math.hypot(ax - bx, ay - by);
      const steps = Math.max(2, Math.ceil(d * 4));
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        if (isSolidChar(this.tileAt(ax + (bx - ax) * t, ay + (by - ay) * t))) return false;
      }
      return true;
    }

    randomRoomTile() {
      const r = ROOMS[Math.floor(Math.random() * ROOMS.length)];
      for (let i = 0; i < 12; i++) {
        const x = r.x0 + Math.floor(Math.random() * (r.x1 - r.x0 + 1));
        const y = r.y0 + Math.floor(Math.random() * (r.y1 - r.y0 + 1));
        if (!isSolidChar(this.grid[y][x])) return { x: x + 0.5, y: y + 0.5 };
      }
      return { x: this.homeSpawn.x, y: this.homeSpawn.y };
    }

    tilePos(ent) { return [Math.floor(ent.zone.x / T), Math.floor(ent.zone.y / T)]; }

    seesPlayer(gh) {
      const px = this.pz.x / T, py = this.pz.y / T;
      const gx = gh.zone.x / T, gy = gh.zone.y / T;
      const d = Math.hypot(gx - px, gy - py);
      const toX = (gx - px) / (d || 1), toY = (gy - py) / (d || 1);
      const f = this.p.facing;
      const inCone = f.x * toX + f.y * toY > 0.77 || d < 2;
      return this.p.flash && this.p.battery > 0 && d < 6.5 && inCone && this.los(gx, gy, px, py);
    }

    setGhostState(gh, s) { gh.state = s; gh.path = []; }

    updateGhost(gh, dt) {
      gh.t += dt;
      const px = this.pz.x / T, py = this.pz.y / T;
      const gx = gh.zone.x / T, gy = gh.zone.y / T;
      const d = Math.hypot(gx - px, gy - py);
      const hears = this.p.moving && d < (this.p.sprinting ? NOISE_SPRINT : NOISE_WALK);
      const aware = !this.p.hidden && (this.seesPlayer(gh) || hears);
      const body = gh.zone.body;

      if (gh.state === "sleep") {
        body.setVelocity(0, 0);
        if (aware) { this.setGhostState(gh, "chase"); gh.lost = 0; return; }
        gh.sleepT -= dt;
        if (gh.sleepT <= 0) { this.setGhostState(gh, "patrol"); gh.idleT = 0; }
        return;
      }

      if (aware && gh.state !== "chase") { this.setGhostState(gh, "chase"); gh.lost = 0; }
      if (gh.state === "chase") {
        if (aware) gh.lost = 0;
        else {
          gh.lost += dt;
          if (gh.lost > 3) this.setGhostState(gh, "return");
        }
      }

      const speed = gh.state === "chase" ? 2.4 + this.notes * 0.25 : (gh.state === "return" ? 1.8 : 1.1);
      const [gtx, gty] = this.tilePos(gh);

      if (gh.state === "chase") {
        gh.pathT -= dt;
        if (gh.pathT <= 0) {
          const [ptx, pty] = [Math.floor(px), Math.floor(py)];
          gh.path = bfs(this.grid, gtx, gty, ptx, pty);
          gh.pathT = 0.3;
        }
      } else if (gh.state === "return") {
        if (gh.path.length === 0) {
          gh.path = bfs(this.grid, gtx, gty, Math.floor(gh.home.x), Math.floor(gh.home.y));
          if (gh.path.length === 0) { gh.state = "sleep"; gh.sleepT = 8 + Math.random() * 6; body.setVelocity(0, 0); return; }
        }
      } else if (gh.state === "patrol") {
        if (gh.idleT > 0) gh.idleT -= dt;
        else if (gh.path.length === 0) {
          const target = this.randomRoomTile();
          gh.path = bfs(this.grid, gtx, gty, Math.floor(target.x), Math.floor(target.y));
          if (gh.path.length === 0) gh.idleT = 1;
        }
        if (gh.path.length === 0 && gh.idleT <= 0 && Math.random() < dt * 0.2) {
          gh.state = "sleep"; gh.sleepT = 5 + Math.random() * 7; body.setVelocity(0, 0); return;
        }
      }

      let tx = null, ty = null;
      if (gh.path.length) { tx = gh.path[0][0] + 0.5; ty = gh.path[0][1] + 0.5; }
      else if (gh.state === "chase") { tx = px; ty = py; }

      if (tx !== null) {
        const dx = tx - gx, dy = ty - gy;
        const dd = Math.hypot(dx, dy);
        if (dd < 0.12) {
          if (gh.path.length) gh.path.shift();
          body.setVelocity(0, 0);
          if (gh.state === "patrol" && gh.path.length === 0) gh.idleT = 1 + Math.random() * 3;
          if (gh.state === "return" && gh.path.length === 0) { gh.state = "sleep"; gh.sleepT = 8 + Math.random() * 6; }
        } else {
          body.setVelocity((dx / dd) * speed * T, (dy / dd) * speed * T);
        }
        // Kalau menabrak tembok terus, buang jalur supaya dicari ulang
        const b = body.blocked;
        gh.stuckT = (!b.none && body.speed < 1) ? gh.stuckT + dt : 0;
        if (gh.stuckT > 0.4) { gh.path = []; gh.stuckT = 0; }
      } else {
        body.setVelocity(0, 0);
      }

      if (!this.p.hidden && gh.state === "chase" && d < 0.6) this.lose(gh);
    }

    /* ---------- PEMAIN ---------- */

    startCharge() {
      if (this.p.battery >= 100) { this.msg("Senter sudah penuh."); return; }
      this.charging = { t: 0 };
      this.msg("Mengisi senter. Jangan bergerak.");
    }

    stepPlayer(dt) {
      const P = this.p;
      if (this.charging) {
        if (this.ghosts.some((g) => g.state === "chase")) {
          this.charging = null;
          this.msg("Dia mendekat! Pengisian dibatalkan.");
        } else {
          this.charging.t += dt;
          this.msg(`Mengisi senter... ${Math.min(100, Math.round(this.charging.t / CHARGE_TIME * 100))}%`);
          if (this.charging.t >= CHARGE_TIME) {
            P.battery = Math.min(100, P.battery + 70);
            this.charging = null;
            AU.charge();
            this.msg("Senter terisi.");
          }
        }
      }

      let ix = 0, iy = 0;
      if (!this.charging && !P.hidden) {
        ix = (keys["d"] || keys["arrowright"] ? 1 : 0) - (keys["a"] || keys["arrowleft"] ? 1 : 0) + this.stick.x;
        iy = (keys["s"] || keys["arrowdown"] ? 1 : 0) - (keys["w"] || keys["arrowup"] ? 1 : 0) + this.stick.y;
      }
      const len = Math.hypot(ix, iy);
      if (len > 1) { ix /= len; iy /= len; }

      P.moving = !P.hidden && !this.charging && len > 0.15;
      P.sprinting = P.moving && !!keys["shift"] && P.stamina > 0;
      P.stamina = P.sprinting
        ? Math.max(0, P.stamina - STAMINA_DRAIN * dt)
        : Math.min(100, P.stamina + STAMINA_REGEN * dt);

      if (P.moving) {
        const n = Math.hypot(ix, iy);
        P.facing = { x: ix / n, y: iy / n };
        const sp = (P.sprinting ? SPRINT : WALK) * T;
        this.pz.body.setVelocity(ix * sp, iy * sp);
        const prev = P.walkPhase;
        P.walkPhase += dt * (P.sprinting ? 15 : 11);
        if (Math.floor(prev / Math.PI) !== Math.floor(P.walkPhase / Math.PI)) AU.step();
      } else {
        this.pz.body.setVelocity(0, 0);
      }

      if (P.flash && P.battery > 0 && !P.hidden) {
        P.battery -= dt * DRAIN;
        if (P.battery <= 0) { P.battery = 0; P.flash = false; this.msg("Baterai habis. Isi di stopkontak."); }
      }

      if (this.tileAt(this.pz.x / T, this.pz.y / T) === "E") { this.win(); }
    }

    /* ---------- INTERAKSI ---------- */

    nearestItem() {
      let best = null, bd = 1.3;
      const px = this.pz.x / T, py = this.pz.y / T;
      for (const it of this.items) {
        if (it.taken) continue;
        const d = Math.hypot(px - it.x, py - it.y);
        if (d < bd) { bd = d; best = it; }
      }
      return best;
    }

    nearestCabinet() {
      let best = null, bd = 1.3;
      const px = this.pz.x / T, py = this.pz.y / T;
      for (const c of this.cabinets) {
        const d = Math.hypot(px - c.x, py - c.y);
        if (d < bd) { bd = d; best = c; }
      }
      return best;
    }

    interact() {
      if (this.mode !== "play") return;
      if (this.charging) { this.charging = null; this.msg("Pengisian dibatalkan."); return; }
      if (this.p.hidden) {
        this.p.hidden = false; $("#veil").hidden = true;
        this.msg("Kamu keluar dari persembunyian.");
        return;
      }
      const it = this.nearestItem();
      if (it) {
        if (it.type === "note") {
          it.taken = true; this.notes++;
          this.removeItem(it);
          AU.pickup();
          showNote(NOTE_TEXT[this.notes - 1] || "Catatan kosong.", this.notes);
          if (this.notes >= 2 && !this.secondGhost) {
            this.secondGhost = true;
            const g = this.makeGhost(SECOND_HOME);
            g.state = "patrol";
            this.ghosts.push(g);
            this.time.delayedCall(600, () => this.msg("Ada langkah lain di lobi..."));
          }
        } else if (it.type === "battery") {
          it.taken = true; this.removeItem(it);
          this.p.battery = Math.min(100, this.p.battery + 50);
          AU.pickup();
          this.msg("Baterai senter +50%.");
        } else if (it.type === "charger") {
          this.startCharge();
        } else if (it.type === "breaker") {
          if (this.notes < 3) this.msg("Sakelarnya macet. Cari ketiga catatan dulu.");
          else if (!this.breakerOn) this.powerOn();
          else this.msg("Lampu sudah menyala.");
        } else if (it.type === "exit") {
          this.msg("Pintu depan masih terkunci.");
        }
        return;
      }
      if (this.nearestCabinet()) {
        this.p.hidden = true;
        $("#veil").hidden = false;
        this.msg("Kamu bersembunyi. Tekan E untuk keluar.");
        return;
      }
      this.msg("Tidak ada yang bisa diperiksa di sini.");
    }

    removeItem(it) {
      if (it.sprite) { this.tweens.killTweensOf(it.sprite); it.sprite.destroy(); it.sprite = null; }
      if (it.glow) { it.glow.destroy(); it.glow = null; }
    }

    powerOn() {
      this.breakerOn = true;
      this.grid.forEach((row, y) => row.forEach((c, x) => { if (c === "X") row[x] = "E"; }));
      if (this.exitBody) { this.walls.remove(this.exitBody, true, true); this.exitBody = null; }
      const br = this.items.find((i) => i.type === "breaker");
      if (br && br.sprite) br.sprite.setTexture("breakerOn");
      const ex = this.items.find((i) => i.type === "exit");
      if (ex) {
        this.exitGlow = this.add.image(ex.x * T, ex.y * T, "exitOpen").setBlendMode(Phaser.BlendModes.ADD).setDepth(0.4);
        this.tweens.add({ targets: this.exitGlow, alpha: 0.4, duration: 700, yoyo: true, repeat: -1 });
      }
      AU.pickup();
      this.msg("Listrik menyala. Pintu depan terbuka.");
    }

    toggleFlash() {
      if (this.mode !== "play") return;
      if (this.p.battery <= 0) { this.msg("Baterai habis. Isi di stopkontak."); return; }
      this.p.flash = !this.p.flash;
    }

    /* ---------- MENANG, KALAH, JEDA ---------- */

    win() {
      if (this.mode !== "play") return;
      this.mode = "win";
      let best = Number(localStorage.getItem(BEST_KEY)) || 0;
      if (!best || this.elapsed < best) { best = this.elapsed; try { localStorage.setItem(BEST_KEY, String(best)); } catch (e) {} }
      showEnd("Kamu keluar dari Kosan 7", `Waktu: ${fmtTime(this.elapsed)} · Terbaik: ${fmtTime(best)}`);
    }

    lose(gh) {
      if (this.mode !== "play") return;
      this.mode = "over";
      this.scareGhost = gh;
      this.scareT = 0;
      this.charging = null;
      AU.scare();
      this.redT = 0.9;
      if (SETTINGS().shake) this.cameras.main.shake(500, 0.012);
      this.scareBg = this.add.rectangle(0, 0, GW, GH, 0x000000).setOrigin(0, 0).setScrollFactor(0).setDepth(190).setAlpha(0);
      this.scareSprite = this.add.sprite(GW / 2, GH / 2, "ghost_chase", 0).setScrollFactor(0).setDepth(200);
      this.scareSprite.anims.play("g-chase");
      endTimer = setTimeout(() => {
        endTimer = null;
        showEnd("Kamu tertangkap", "Dia sudah menunggu di lorong. Coba lagi?");
      }, 2000);
    }

    setMode(m) { this.mode = m; }

    /* ---------- CAHAYA ---------- */

    drawDarkness(flicker) {
      const ctx = this.darkTex.getContext();
      const cam = this.cameras.main;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, GW, GH);
      ctx.fillStyle = flicker ? "rgba(0,0,0,.995)" : "rgba(0,0,0,.97)";
      ctx.fillRect(0, 0, GW, GH);

      ctx.globalCompositeOperation = "destination-out";
      const px = (this.pz.x - cam.worldView.x) * cam.zoom;
      const py = (this.pz.y - cam.worldView.y) * cam.zoom;
      const lit = this.p.flash && this.p.battery > 0 && !this.p.hidden;

      // Cahaya sekitar: lebih kecil saat senter mati
      const ambR = (this.p.flash && this.p.battery > 0 ? 2.4 : 1.4) * T * ZOOM;
      ctx.fillStyle = TI.radial(ctx, px, py, ambR, [[0, "rgba(0,0,0,1)"], [0.7, "rgba(0,0,0,.6)"], [1, "rgba(0,0,0,0)"]]);
      ctx.beginPath(); ctx.arc(px, py, ambR, 0, Math.PI * 2); ctx.fill();

      // Kerucut senter
      if (lit) {
        const f = this.p.facing;
        const ang = Math.atan2(f.y, f.x);
        const R = 6.5 * T * ZOOM * (flicker ? 0.5 : 1);
        const half = 0.6;
        ctx.save();
        ctx.beginPath(); ctx.moveTo(px, py); ctx.arc(px, py, R, ang - half, ang + half); ctx.closePath();
        ctx.clip();
        ctx.fillStyle = TI.radial(ctx, px, py, R, [[0, "rgba(0,0,0,1)"], [0.8, "rgba(0,0,0,.9)"], [1, "rgba(0,0,0,0)"]]);
        ctx.fillRect(px - R, py - R, R * 2, R * 2);
        ctx.restore();
      }
      ctx.globalCompositeOperation = "source-over";
      this.darkTex.refresh();
    }

    /* ---------- VISUAL PER FRAME ---------- */

    syncVisuals() {
      const cam = this.cameras.main;
      const bob = this.p.moving ? Math.abs(Math.sin(this.p.walkPhase)) * -2 : 0;
      const P = this.p;

      // Karakter
      this.ps.setPosition(this.pz.x, this.pz.y - T * 0.1 + bob);
      this.ps.setDepth(this.pz.y / 20);
      this.pShadow.setPosition(this.pz.x, this.pz.y + T * 0.35).setDepth(this.pz.y / 20 - 0.05);
      const scared = !P.hidden && this.ghosts.some((g) => g.state === "chase" && Math.hypot(g.zone.x - this.pz.x, g.zone.y - this.pz.y) < 4 * T);
      let anim = "p-walk";
      if (this.charging || P.hidden) anim = "p-crouch";
      else if (scared) anim = "p-run";
      else if (!P.moving) anim = "p-idle";
      if (this.ps.anims.currentAnim?.key !== anim) this.ps.anims.play(anim);
      // Sprite jalan menghadap kanan; dibalik saat bergerak ke kiri
      if (Math.abs(P.facing.x) > Math.abs(P.facing.y)) this.ps.setFlipX(P.facing.x < 0);
      this.ps.setAlpha(P.hidden ? 0.45 : 1);

      // Hantu
      for (const gh of this.ghosts) {
        const chase = gh.state === "chase";
        const want = chase ? "g-chase" : "g-idle";
        if (gh.sprite.anims.currentAnim?.key !== want) gh.sprite.anims.play(want);
        gh.sprite.setPosition(gh.zone.x, gh.zone.y - T * 0.05 + Math.sin(gh.t * 2) * 1.5);
        gh.sprite.setAlpha(gh.state === "sleep" ? 0.6 : 1);
        gh.sprite.setDepth(gh.zone.y / 20);
        gh.shadow.setPosition(gh.zone.x, gh.zone.y + T * 0.42).setDepth(gh.zone.y / 20 - 0.05);
        gh.red.setVisible(chase).setPosition(gh.zone.x, gh.zone.y - T * 0.2);
        if (chase) gh.red.setAlpha(0.6 + 0.3 * Math.sin(this.animT * 9));
      }

      // Lampu lobi & stopkontak
      this.lobbyLights.forEach((l, i) => {
        const flick = this.breakerOn ? 0.75 + 0.15 * Math.sin(this.animT * (7 + i * 2)) : 0;
        l.setAlpha(flick);
      });
      for (const it of this.items) {
        if (it.type === "charger" && it.glow) it.glow.setAlpha(this.charging ? 0.35 + 0.3 * Math.sin(this.animT * 8) : 0);
      }

      // Kilatan merah saat tertangkap (dihitung di update)
      this.redRect.setAlpha(this.mode === "over" ? 0.2 : Math.min(0.55, Math.max(0, this.redT) * 0.7));
    }

    drawDust() {
      this.dustG.clear();
      this.dustG.fillStyle(0xe6dcff, 0.35);
      for (const d of this.dust) {
        d.p += 0.01;
        d.x += Math.sin(d.p) * 0.4;
        d.y -= d.s * 0.4;
        if (d.y < 0) d.y = GH;
        this.dustG.fillRect(d.x, d.y, 1.5, 1.5);
      }
    }

    /* ---------- LOOP ---------- */

    update(time, delta) {
      const dt = Math.min(0.05, delta / 1000);
      this.animT += dt;

      if (this.mode === "play") {
        this.elapsed += dt;
        this.stepPlayer(dt);
        if (this.mode === "play") {
          this.ghosts.forEach((g) => this.updateGhost(g, dt));
          this.ambientSounds(dt);
        }
      } else if (this.mode === "menu" || this.mode === "pause") {
        this.ghosts.forEach((g) => { g.zone.body.setVelocity(0, 0); });
      } else if (this.mode === "over") {
        this.scareT += dt;
        const k = clamp(this.scareT / 0.4, 0, 1);
        const H = GH * (0.7 + 0.8 * k);
        this.scareBg.setAlpha(0.5 + 0.5 * k);
        const jitter = (Math.random() - 0.5) * 6 * (1 - k * 0.5);
        this.scareSprite.setPosition(GW / 2 + jitter, GH / 2 + (1 - k) * 30);
        this.scareSprite.setScale(H / 900);
      }
      if (this.redT > 0) this.redT -= dt;

      this.syncVisuals();
      this.grain.tilePositionX = Math.random() * 128;
      this.grain.tilePositionY = Math.random() * 128;
      this.drawDust();
      const flicker = this.flickerT > 0 || (this.p.flash && this.p.battery > 0 && this.p.battery < 15 && Math.random() < 0.3);
      if (this.mode === "play" && this.flickerT > 0) this.flickerT -= dt;
      else if (this.mode === "play" && Math.random() < dt * 0.06) this.flickerT = 0.35;
      this.drawDarkness(flicker);

      this.uiT += dt;
      if (this.uiT > 0.1) { this.uiT = 0; this.updateHud(); }
    }

    ambientSounds(dt) {
      this.creakT -= dt;
      if (this.creakT <= 0) { AU.creak(); this.creakT = 6 + Math.random() * 8; }
      this.ambT -= dt;
      if (this.ambT <= 0) { AU.ambientEvent(); this.ambT = 14 + Math.random() * 14; }
      this.whisperT -= dt;
      if (this.whisperT <= 0) {
        const near = this.ghosts.some((g) => g.state === "patrol" && Math.hypot(g.zone.x - this.pz.x, g.zone.y - this.pz.y) < 6 * T);
        if (near) AU.whisper();
        this.whisperT = 5 + Math.random() * 6;
      }
      const chasing = this.ghosts.find((g) => g.state === "chase");
      if (chasing) {
        this.heartT -= dt;
        if (this.heartT <= 0) {
          const d = Math.hypot(chasing.zone.x - this.pz.x, chasing.zone.y - this.pz.y) / T;
          AU.heartbeat();
          this.heartT = 0.9 - 0.45 * clamp(1 - d / 8, 0, 1);
        }
      }
      if (this.msgT > 0) { this.msgT -= dt; if (this.msgT <= 0) this.msg(""); }
    }

    msg(text) {
      const m = $("#msg");
      if (!text) { m.hidden = true; this.msgT = 0; return; }
      m.textContent = text;
      m.hidden = false;
      this.msgT = this.charging ? 0.2 : 3.2;
    }

    updateHud() {
      $("#timer").textContent = fmtTime(this.elapsed);
      const P = this.p;
      const b = clamp(P.battery, 0, 100);
      const level = b > 40 ? "" : (b > 15 ? "mid" : "low");
      const fill = $("#battFill");
      fill.className = "batt-fill " + level + (b > 0 && b <= 15 ? " blink" : "");
      fill.firstElementChild.style.height = b + "%";
      $("#batteryText").textContent = Math.round(b) + "%";
      $("#notesText").textContent = `${this.notes}/3`;
      let status = "Senter mati";
      if (P.hidden) status = "Bersembunyi";
      else if (this.charging) status = "Mengisi senter";
      else if (P.sprinting) status = "Berlari";
      else if (P.flash && P.battery > 0) status = "Senter menyala";
      if (!P.hidden && P.stamina < 25) status += " · napas berat";
      $("#status").textContent = status;

      const chasing = this.ghosts.some((g) => g.state === "chase");
      const near = this.ghosts.some((g) => g.state !== "sleep" && Math.hypot(g.zone.x - this.pz.x, g.zone.y - this.pz.y) < 8 * T);
      $("#threat").textContent = chasing ? "Dia mengejarmu!" : (near ? "Ada sesuatu di dekatmu..." : "Tenang...");

      const it = this.nearestItem();
      let hint = "";
      if (this.charging) hint = "E: Batalkan pengisian";
      else if (P.hidden) hint = "E: Keluar dari persembunyian";
      else if (it) hint = { note: "E: Ambil catatan", battery: "E: Ambil baterai", charger: "E: Isi senter", breaker: "E: Nyalakan sakelar", exit: "Pintu depan" }[it.type] || "";
      else if (this.nearestCabinet()) hint = "E: Bersembunyi di sebelah lemari";
      if (hint !== this.hintText) { this.hintText = hint; $("#hint").textContent = hint; }
    }
  }

  /* ---------- LAYAR, MENU, DAN INPUT (DOM) ---------- */

  function showNote(text, n) {
    $("#noteText").textContent = text;
    $("#noteCount").textContent = `Catatan ${n}/3`;
    $("#notePanel").hidden = false;
  }

  function showEnd(title, text) {
    $("#endTitle").textContent = title;
    $("#endText").textContent = text;
    $("#end").hidden = false;
  }

  function setOverlay(id, show) { $(id).hidden = !show; }

  function isPortrait() {
    return window.matchMedia("(orientation: portrait)").matches && window.innerWidth < 900;
  }

  function lockLandscape() {
    try {
      const el = document.documentElement;
      if (el.requestFullscreen && !document.fullscreenElement) el.requestFullscreen().catch(() => {});
      if (screen.orientation && screen.orientation.lock) screen.orientation.lock("landscape").catch(() => {});
    } catch (e) { /* tidak didukung */ }
  }

  function startGame() {
    if (!scene) return;
    AU.start();
    lockLandscape();
    setOverlay("#end", false);
    setOverlay("#pause", false);
    $("#notePanel").hidden = true;
    if (endTimer) { clearTimeout(endTimer); endTimer = null; }
    pendingStart = true;
    scene.scene.restart();
  }

  function togglePause() {
    if (!scene) return;
    if (scene.mode === "play") { scene.setMode("pause"); setOverlay("#pause", true); }
    else if (scene.mode === "pause") { scene.setMode("play"); setOverlay("#pause", false); }
  }

  function toggleMute() {
    $("#btnMute").textContent = AU.toggleMute() ? "Suara: mati" : "Suara: nyala";
  }

  window.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
    keys[k] = true;
    if (e.repeat || !scene) return;
    if (k === "e") scene.interact();
    if (k === "f") scene.toggleFlash();
    if (k === "p") togglePause();
    if (k === "m") toggleMute();
  });
  window.addEventListener("keyup", (e) => { keys[e.key.toLowerCase()] = false; });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && scene && scene.mode === "play") togglePause();
  });
  window.addEventListener("orientationchange", () => {
    if (scene && scene.mode === "play" && isPortrait()) togglePause();
  });

  // Joystick sentuh
  const joy = $("#joy"), knob = $("#knob");
  let joyActive = false, joyCx = 0, joyCy = 0;
  const JOY_R = 44;
  function joyMove(e) {
    if (!scene) return;
    const dx = e.clientX - joyCx, dy = e.clientY - joyCy;
    const d = Math.hypot(dx, dy) || 1;
    const k = Math.min(d, JOY_R) / JOY_R;
    scene.stick = { x: (dx / d) * k, y: (dy / d) * k };
    knob.style.transform = `translate(${(dx / d) * Math.min(d, JOY_R) * 0.6}px, ${(dy / d) * Math.min(d, JOY_R) * 0.6}px)`;
  }
  joy.addEventListener("pointerdown", (e) => {
    joyActive = true;
    const r = joy.getBoundingClientRect();
    joyCx = r.left + r.width / 2; joyCy = r.top + r.height / 2;
    joy.setPointerCapture(e.pointerId);
    joyMove(e);
  });
  joy.addEventListener("pointermove", (e) => { if (joyActive) joyMove(e); });
  const joyEnd = () => {
    joyActive = false;
    if (scene) scene.stick = { x: 0, y: 0 };
    knob.style.transform = "translate(0,0)";
  };
  joy.addEventListener("pointerup", joyEnd);
  joy.addEventListener("pointercancel", joyEnd);

  $("#btnResume").addEventListener("click", togglePause);
  $("#btnMenuPause").addEventListener("click", () => {
    if (scene) scene.setMode("menu");
    setOverlay("#pause", false);
    window.KosanMenu.showHome();
  });
  $("#btnRetry").addEventListener("click", startGame);
  $("#btnMenuEnd").addEventListener("click", () => {
    if (scene) scene.setMode("menu");
    setOverlay("#end", false);
    window.KosanMenu.showHome();
  });
  $("#noteClose").addEventListener("click", () => { $("#notePanel").hidden = true; });
  $("#btnFlash").addEventListener("click", () => scene && scene.toggleFlash());
  $("#btnAct").addEventListener("click", () => scene && scene.interact());
  $("#btnMute").addEventListener("click", toggleMute);

  // Peta layar: mulai dari layar tanpa scene aktif sampai Phaser siap
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: "game",
    width: GW,
    height: GH,
    backgroundColor: "#050408",
    pixelArt: false,
    roundPixels: true,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    physics: { default: "arcade", arcade: { gravity: { x: 0, y: 0 }, debug: false } },
    scene: [KosanScene]
  });
  window.kosanGame = game;

  window.KosanGame = { start: startGame, togglePause };
})();
