/*
  GAMBAR KARAKTER DAN HANTU (ilustrasi 2D berlapis, digambar langsung di canvas).
  Koordinat: tinggi karakter 100 unit, kaki di y = 0, pusat x = 0.
  Fungsi ini dipanggil tiap frame dengan skala ke ukuran layar.
*/
(function () {
  "use strict";
  const TAU = Math.PI * 2;

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function lin(ctx, y0, y1, stops) {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    stops.forEach(([o, c]) => g.addColorStop(o, c));
    return g;
  }

  // Helper: mulai transformasi, skala, dan kembalikan konteks dalam unit karakter
  function begin(ctx, cx, cy, h, flip) {
    const s = h / 100;
    ctx.save();
    ctx.translate(cx, cy + h / 2);
    ctx.scale(s * (flip ? -1 : 1), s);
  }

  /* ---------- KARAKTER ---------- */
  // o: { view: "down"|"up"|"side", phase, flash, hidden, flip }
  function drawPlayerProc(ctx, cx, cy, h, o) {
    begin(ctx, cx, cy, h, o.view === "side" && o.flip);
    const sw = Math.sin(o.phase || 0);
    const alpha = o.hidden ? 0.4 : 1;
    ctx.globalAlpha = alpha;

    // Bayangan di tanah
    ctx.fillStyle = "rgba(0,0,0,.35)";
    ctx.beginPath(); ctx.ellipse(0, 1, 22, 4, 0, 0, TAU); ctx.fill();

    // Badan naik-turun sedikit setiap langkah
    const bob = o.phase ? Math.abs(Math.sin(o.phase)) * -2.2 : 0;
    ctx.translate(0, bob);
    if (o.view === "side") drawPlayerSide(ctx, sw, o);
    else drawPlayerFront(ctx, sw, o, o.view === "up");

    // Lampu senter di tangan
    if (o.flash && !o.hidden) {
      ctx.fillStyle = "#2a2a30";
      rr(ctx, o.view === "side" ? 8 : 16, -46, 14, 5, 2); ctx.fill();
      ctx.fillStyle = "#fff3c4";
      ctx.beginPath(); ctx.arc(o.view === "side" ? 22 : 30, -43.5, 2.2, 0, TAU); ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function jeans(ctx, x, y, w, hgt, swing) {
    ctx.fillStyle = lin(ctx, y, y + hgt, [[0, "#3a4a72"], [1, "#1c2236"]]);
    rr(ctx, x, y + swing, w, hgt, 3); ctx.fill();
  }

  function shoe(ctx, x, y, swing) {
    ctx.fillStyle = "#1d1a20";
    ctx.beginPath(); ctx.ellipse(x + 2, y + swing, 7, 3.6, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.12)";
    ctx.fillRect(x - 2, y - 1 + swing, 6, 1);
  }

  function drawPlayerFront(ctx, sw, o, back) {
    const legL = sw * 8, legR = -sw * 8;
    // Kaki
    jeans(ctx, -13, -44, 10, 40, legL);
    jeans(ctx, 3, -44, 10, 40, legR);
    shoe(ctx, -13, -2, legL);
    shoe(ctx, 3, -2, legR);

    // Lengan (diayun berlawanan dengan kaki)
    [[-1, -sw], [1, sw]].forEach(([side, s]) => {
      ctx.save();
      ctx.translate(side * 20, -68);
      ctx.rotate(s * 0.45 * side * -1);
      ctx.fillStyle = lin(ctx, 0, 30, [[0, "#5a86e0"], [1, "#2b4b92"]]);
      rr(ctx, -4.5, -2, 9, 32, 4.5); ctx.fill();
      ctx.fillStyle = "#f0c4a0";
      ctx.beginPath(); ctx.arc(0, 31, 4, 0, TAU); ctx.fill();
      ctx.restore();
    });

    // Badan (hoodie)
    ctx.fillStyle = lin(ctx, -72, -36, [[0, "#6b95ea"], [1, "#2b4b92"]]);
    rr(ctx, -17, -72, 34, 34, 9); ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,.25)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-4, -60); ctx.lineTo(-4, -50); ctx.moveTo(4, -60); ctx.lineTo(4, -50); ctx.stroke();
    ctx.fillStyle = "rgba(0,0,0,.18)";
    rr(ctx, -9, -48, 18, 9, 3); ctx.fill();

    // Leher
    ctx.fillStyle = "#e3b493";
    rr(ctx, -5, -80, 10, 10, 3); ctx.fill();

    // Kepala
    drawHead(ctx, 0, -92, 15, 17, back, "front");
  }

  function drawPlayerSide(ctx, sw, o) {
    const legF = sw * 9, legB = -sw * 9;
    jeans(ctx, -6, -44, 10, 40, legB);
    shoe(ctx, -6, -2, legB);
    jeans(ctx, -1, -44, 10, 40, legF);
    shoe(ctx, -1, -2, legF);

    // Lengan depan
    ctx.save();
    ctx.translate(2, -68);
    ctx.rotate(sw * 0.5);
    ctx.fillStyle = lin(ctx, 0, 30, [[0, "#5a86e0"], [1, "#2b4b92"]]);
    rr(ctx, -4.5, -2, 9, 32, 4.5); ctx.fill();
    ctx.fillStyle = "#f0c4a0";
    ctx.beginPath(); ctx.arc(0, 31, 4, 0, TAU); ctx.fill();
    ctx.restore();

    // Badan
    ctx.fillStyle = lin(ctx, -72, -36, [[0, "#6b95ea"], [1, "#2b4b92"]]);
    rr(ctx, -12, -72, 24, 34, 8); ctx.fill();
    ctx.fillStyle = "rgba(0,0,0,.18)";
    rr(ctx, -6, -46, 14, 8, 3); ctx.fill();

    ctx.fillStyle = "#e3b493";
    rr(ctx, -3, -80, 8, 10, 3); ctx.fill();
    drawHead(ctx, 1, -92, 14, 16, false, "side");
  }

  // Kepala: kulit, rambut, mata, dan mulut
  function drawHead(ctx, x, y, rx, ry, back, view) {
    ctx.fillStyle = lin(ctx, y - ry, y + ry, [[0, "#f7d4b6"], [1, "#d8a07f"]]);
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill();

    // Rambut
    ctx.fillStyle = lin(ctx, y - ry - 4, y, [[0, "#4a3428"], [1, "#22160f"]]);
    ctx.beginPath();
    if (view === "side") {
      ctx.ellipse(x - 2, y - 3, rx + 1, ry + 1, 0, Math.PI * 0.95, Math.PI * 2.1);
      ctx.lineTo(x - rx + 2, y + 6);
      ctx.lineTo(x - 2, y - 2);
    } else {
      ctx.ellipse(x, y - 2, rx + 1, ry, 0, Math.PI, 0);
      if (back) { ctx.lineTo(x + rx, y + ry * 0.8); ctx.quadraticCurveTo(x, y + ry * 0.2, x - rx, y + ry * 0.8); }
      else { ctx.quadraticCurveTo(x + rx * 0.2, y - ry * 0.2, x + rx - 1, y - 2); ctx.quadraticCurveTo(x, y - ry * 0.4, x - rx + 1, y - 2); }
    }
    ctx.closePath(); ctx.fill();

    if (back) return;
    ctx.fillStyle = "#141018";
    if (view === "side") {
      ctx.beginPath(); ctx.ellipse(x + rx * 0.45, y + 1, 2, 2.6, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.85)";
      ctx.fillRect(x + rx * 0.45 + 0.6, y - 0.4, 0.8, 0.8);
      ctx.fillStyle = "#c97a6a";
      ctx.beginPath(); ctx.arc(x + rx * 0.6, y + ry * 0.45, 1.4, 0, Math.PI); ctx.fill();
    } else {
      [-rx * 0.4, rx * 0.4].forEach((ex) => {
        ctx.beginPath(); ctx.ellipse(x + ex, y + 1, 2.3, 2.8, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,.85)";
        ctx.fillRect(x + ex + 0.5, y - 0.4, 0.9, 0.9);
        ctx.fillStyle = "#141018";
      });
      ctx.strokeStyle = "#8a5a48"; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(x, y + ry * 0.5, 3, 0.2, Math.PI - 0.2); ctx.stroke();
    }
  }

  /* ---------- HANTU ---------- */
  // o: { t, state: "sleep"|"patrol"|"chase"|"return", scare: boolean }
  function drawGhostProc(ctx, cx, cy, h, o) {
    const chase = o.state === "chase" || o.scare;
    const sleep = o.state === "sleep";
    const t = o.t || 0;
    begin(ctx, cx, cy, h, false);

    const sway = Math.sin(t * 2) * 2.5;
    const open = o.scare ? 1 : chase ? 0.55 + 0.45 * Math.sin(t * 9) : 0.12 + 0.05 * Math.sin(t * 2);
    const eyeGlow = chase ? "#ff2a3d" : (sleep ? "#3a0a12" : "#8a0f1c");
    ctx.globalAlpha = sleep ? 0.75 : 1;

    // Aura gelap
    const aura = ctx.createRadialGradient(0, -55, 10, 0, -55, 70);
    aura.addColorStop(0, chase ? "rgba(120,0,30,.35)" : "rgba(0,0,0,.25)");
    aura.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = aura;
    ctx.beginPath(); ctx.arc(0, -55, 70, 0, TAU); ctx.fill();

    // Badan/jubah dengan ujung bergelombang
    const bodyPath = () => {
      ctx.beginPath();
      ctx.moveTo(-22, -68);
      ctx.bezierCurveTo(-32, -44, -28, -20, -22 + sway * 0.4, -4);
      for (let i = 0; i <= 6; i++) {
        const x = -22 + i * (44 / 6);
        const y = -2 + Math.sin(t * 4 + i * 1.3) * 3;
        ctx.lineTo(x + sway * 0.2, y);
      }
      ctx.bezierCurveTo(28, -20, 32, -44, 22, -68);
      ctx.bezierCurveTo(14, -84, -14, -84, -22, -68);
      ctx.closePath();
    };
    ctx.fillStyle = lin(ctx, -86, 0, [[0, "#2e2448"], [0.6, "#110b1e"], [1, "#030208"]]);
    bodyPath(); ctx.fill();

    // Garis tepi cahaya tipis supaya siluetnya terbaca di gelap
    ctx.strokeStyle = "rgba(170,176,220,.28)";
    ctx.lineWidth = 1.1;
    bodyPath(); ctx.stroke();

    // Tudung kepala
    ctx.fillStyle = lin(ctx, -110, -60, [[0, "#1a1430"], [1, "#0a0712"]]);
    ctx.beginPath();
    ctx.moveTo(-22, -66);
    ctx.quadraticCurveTo(-18, -112, sway * 0.5, -106);
    ctx.quadraticCurveTo(18, -112, 22, -66);
    ctx.quadraticCurveTo(0, -74, -22, -66);
    ctx.fill();

    // Wajah (lubang gelap)
    ctx.fillStyle = "#000";
    ctx.beginPath(); ctx.ellipse(0, -70, 11, 14, 0, 0, TAU); ctx.fill();

    // Mata: dua celah bercahaya
    [-5.5, 5.5].forEach((ex) => {
      const g = ctx.createRadialGradient(ex, -72, 0, ex, -72, 5);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(0.3, eyeGlow);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.shadowColor = eyeGlow;
      ctx.shadowBlur = chase ? 14 : 5;
      ctx.beginPath(); ctx.ellipse(ex, -72, 2.6, 4.6, 0, 0, TAU); ctx.fill();
    });
    ctx.shadowBlur = 0;

    // Mulut
    ctx.fillStyle = "#000";
    ctx.beginPath(); ctx.ellipse(0, -58, 4 + open * 1.5, 1 + open * 6, 0, 0, TAU); ctx.fill();

    // Lengan panjang
    [-1, 1].forEach((side, i) => {
      const sx = side * 22, sy = -62;
      let hx, hy, cxp, cyp;
      if (chase || o.scare) {
        hx = side * 30 + Math.sin(t * 8 + i) * 2; hy = -104 + Math.sin(t * 6 + i) * 3;
        cxp = side * 36; cyp = -80;
      } else {
        hx = side * 36 + Math.sin(t * 1.5 + i) * 3; hy = -34 + Math.sin(t * 1.5 + i * 2) * 3;
        cxp = side * 30; cyp = -50;
      }
      ctx.strokeStyle = "#0a0712";
      ctx.lineCap = "round";
      ctx.lineWidth = 5.5;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(cxp, cyp, hx, hy); ctx.stroke();
      ctx.strokeStyle = "rgba(170,176,220,.18)";
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(cxp, cyp, hx, hy); ctx.stroke();
      // Jari
      ctx.strokeStyle = "#0a0712";
      ctx.lineWidth = 2;
      [-4, 0, 4].forEach((d) => {
        ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + side * 3 + d * 0.2, hy + 6 + d * 0.3); ctx.stroke();
      });
    });

    // Serpihan ekor yang melayang
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 4; i++) {
      ctx.strokeStyle = "rgba(160,170,220," + (0.12 + i * 0.02) + ")";
      ctx.beginPath();
      const x0 = -20 + i * 13;
      ctx.moveTo(x0, -4);
      ctx.bezierCurveTo(x0 + Math.sin(t * 2 + i) * 4, 10, x0 - 4, 16, x0 + Math.sin(t * 3 + i) * 6, 20 + i * 2);
      ctx.stroke();
    }

    ctx.restore();
    ctx.globalAlpha = 1;
  }

  /* ---------- GAMBAR ASLI (assets/img), dengan frame animasi ---------- */
  const N_IDLE = 6, N_WALK = 8, N_RUN = 6, N_CROUCH = 6, N_GHOST = 8;
  const IMG = {}, ok = {};
  function load(key, src) {
    const im = new Image();
    im.onload = () => { ok[key] = true; };
    im.onerror = () => { ok[key] = false; };
    im.src = src;
    IMG[key] = im;
  }
  load("idle", "assets/img/char_idle.jpg");
  load("walk", "assets/img/char_walk.jpg");
  load("run", "assets/img/char_run.jpg");
  load("crouch", "assets/img/char_crouch.jpg");
  load("ghostIdle", "assets/img/ghost_idle.webp");
  load("ghostChase", "assets/img/ghost_chase.webp");

  // Gambar frame-frame dalam satu lembar (sprite sheet), dipotong berurutan dari kiri ke kanan
  function sheetFrame(ctx, im, n, index, dx, dy, dw, dh) {
    const fw = im.naturalWidth / n;
    ctx.drawImage(im, index * fw, 0, fw, im.naturalHeight, dx, dy, dw, dh);
  }

  // o: { view, flip, phase, t, hidden, crouch, scared }
  //  - crouch : sedang bersembunyi atau mengisi senter -> pose jongkok
  //  - scared : hantu mengejar dari dekat -> pose lari panik
  //  - phase  : sedang berjalan -> siklus jalan samping
  //  - diam menghadap bawah -> pose diam depan
  //  - diam lainnya -> pose jalan frame pertama (menghadap kanan)
  function drawPlayer(ctx, cx, cy, h, o) {
    if (!ok.walk) return drawPlayerProc(ctx, cx, cy, h, o);
    const t = o.t || 0;
    let src, n, index, sideFacing = true;

    if (o.crouch && ok.crouch) {
      src = IMG.crouch; n = N_CROUCH; index = Math.floor(t * 3) % n;
    } else if (o.scared && ok.run) {
      src = IMG.run; n = N_RUN; index = Math.floor(t * 10) % n;
    } else if (o.phase) {
      src = IMG.walk; n = N_WALK;
      const p = ((o.phase % TAU) + TAU) % TAU;
      index = Math.floor(p / TAU * N_WALK) % N_WALK;
    } else if (o.view === "down" && ok.idle) {
      src = IMG.idle; n = N_IDLE; index = Math.floor(t * 2.5) % n; sideFacing = false;
    } else {
      src = IMG.walk; n = N_WALK; index = 0;
    }

    const fw = src.naturalWidth / n;
    const w = h * (fw / src.naturalHeight);
    const flip = sideFacing && o.view === "side" && o.flip;

    ctx.save();
    ctx.globalAlpha = o.hidden ? 0.45 : 1;
    ctx.globalCompositeOperation = "screen";
    ctx.translate(cx, cy);
    if (flip) ctx.scale(-1, 1);
    sheetFrame(ctx, src, n, index, -w / 2, -h / 2, w, h);
    ctx.restore();
  }

  // o: { t, state, scare }
  function drawGhost(ctx, cx, cy, h, o) {
    if (!ok.ghostIdle || !ok.ghostChase) return drawGhostProc(ctx, cx, cy, h, o);
    const chase = o.state === "chase" || o.scare;
    const sleep = o.state === "sleep";
    const im = chase ? IMG.ghostChase : IMG.ghostIdle;
    const t = o.t || 0;
    const rate = chase ? 10 : (sleep ? 2 : 4);
    const index = Math.floor((((t * rate) % N_GHOST) + N_GHOST) % N_GHOST);
    const fw = im.naturalWidth / N_GHOST;
    const w = h * (fw / im.naturalHeight);

    ctx.save();
    ctx.globalAlpha = sleep ? 0.6 : 1;
    ctx.translate(cx, cy);
    if (chase) {
      const g = ctx.createRadialGradient(0, -h * 0.2, h * 0.05, 0, -h * 0.2, h * 0.65);
      g.addColorStop(0, "rgba(215,38,61,.45)");
      g.addColorStop(1, "rgba(215,38,61,0)");
      ctx.fillStyle = g;
      ctx.fillRect(-h, -h, h * 2, h * 2);
    }
    sheetFrame(ctx, im, N_GHOST, index, -w / 2, -h / 2, w, h);
    ctx.restore();
  }

  window.KosanArt = { drawPlayer, drawGhost };
})();
