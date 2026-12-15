/*
  VISUAL KOSAN 7 (Phaser 4). Semua tekstur dibuat sekali di canvas lalu dipakai ulang:
  - peta statis (lantai, dinding bata, bayangan tepi) di-bake jadi satu gambar besar
  - ikon item, cahaya, bayangan, butir film, dan vignette
  Fungsi ini hanya membuat tekstur. Logika ada di game.js.
*/
(function () {
  "use strict";
  const { hash } = window.KosanRules;

  // Buat canvas texture hanya kalau belum ada (tekstur bertahan antar restart scene).
  function makeTex(scene, key, w, h, draw) {
    if (scene.textures.exists(key)) return key;
    const t = scene.textures.createCanvas(key, w, h);
    draw(t.getContext(), w, h);
    t.refresh();
    return key;
  }

  function radial(c, x, y, r, stops) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    stops.forEach(([o, col]) => g.addColorStop(o, col));
    return g;
  }

  function buildIcons(scene, T) {
    makeTex(scene, "px", 1, 1, (c) => { c.fillStyle = "#fff"; c.fillRect(0, 0, 1, 1); });

    makeTex(scene, "glow", 128, 128, (c) => {
      c.fillStyle = radial(c, 64, 64, 64, [[0, "rgba(255,255,255,1)"], [1, "rgba(255,255,255,0)"]]);
      c.fillRect(0, 0, 128, 128);
    });

    makeTex(scene, "redglow", 128, 128, (c) => {
      c.fillStyle = radial(c, 64, 64, 64, [[0, "rgba(230,30,60,.55)"], [1, "rgba(230,30,60,0)"]]);
      c.fillRect(0, 0, 128, 128);
    });

    makeTex(scene, "shadow", 64, 32, (c) => {
      c.fillStyle = radial(c, 32, 16, 32, [[0, "rgba(0,0,0,.6)"], [1, "rgba(0,0,0,0)"]]);
      c.save(); c.translate(32, 16); c.scale(1, 0.5); c.translate(-32, -16);
      c.fillRect(0, 0, 64, 32); c.restore();
    });

    // Butir film: noise kecil yang diulang
    makeTex(scene, "grain", 128, 128, (c) => {
      for (let i = 0; i < 2600; i++) {
        c.fillStyle = `rgba(255,255,255,${Math.random() * 0.25})`;
        c.fillRect(Math.random() * 128, Math.random() * 128, 1, 1);
      }
    });

    // Kertas catatan dengan sudut melengkung dan tulisan samar
    makeTex(scene, "note", 40, 48, (c) => {
      c.fillStyle = "rgba(0,0,0,.45)"; c.fillRect(4, 6, 30, 38);
      c.fillStyle = "#f4e7b0"; c.fillRect(2, 2, 30, 38);
      c.fillStyle = "#e6d28a"; c.fillRect(2, 34, 30, 6);
      c.fillStyle = "#8a7a4a";
      for (let i = 0; i < 5; i++) c.fillRect(7, 9 + i * 5, 20 - (i % 2) * 6, 2);
      c.fillStyle = "#b8332a"; c.beginPath(); c.arc(26, 8, 2.5, 0, Math.PI * 2); c.fill();
    });

    // Baterai senter: badan hijau dengan kutub
    makeTex(scene, "battery", 40, 30, (c) => {
      c.fillStyle = "rgba(0,0,0,.45)"; c.fillRect(3, 5, 34, 24);
      c.fillStyle = "#0d2b1f"; c.fillRect(1, 2, 34, 24);
      c.fillStyle = "#3DDC97"; c.fillRect(4, 5, 24, 18);
      c.fillStyle = "rgba(255,255,255,.35)"; c.fillRect(4, 5, 24, 4);
      c.fillStyle = "#111"; c.fillRect(35, 10, 4, 10);
    });

    // Stopkontak: pelat putih dengan dua lubang, bercahaya saat dipakai
    makeTex(scene, "charger", 44, 50, (c) => {
      c.fillStyle = "rgba(0,0,0,.45)"; c.fillRect(5, 6, 34, 42);
      c.fillStyle = "#e8e2d0"; c.fillRect(2, 2, 34, 42);
      c.fillStyle = "#9a9486"; c.fillRect(2, 2, 34, 3);
      c.fillStyle = "#111";
      c.fillRect(9, 16, 5, 9); c.fillRect(22, 16, 5, 9);
      c.fillRect(14, 30, 8, 3);
    });

    // Sakelar utama: kotak logam dengan tuas, merah saat mati, hijau saat menyala
    ["breakerOff", "breakerOn"].forEach((key) => {
      makeTex(scene, key, 48, 48, (c) => {
        c.fillStyle = "rgba(0,0,0,.5)"; c.fillRect(6, 7, 40, 40);
        c.fillStyle = "#4a4a55"; c.fillRect(2, 2, 40, 40);
        c.fillStyle = "#222"; c.fillRect(8, 8, 28, 28);
        c.fillStyle = key === "breakerOn" ? "#3DDC97" : "#D7263D";
        c.fillRect(14, 14, 16, 16);
        c.fillStyle = "rgba(255,255,255,.2)"; c.fillRect(2, 2, 40, 2);
      });
    });

    // Lemari: dua pintu kayu ungu, dengan pegangan kuning
    makeTex(scene, "cabinet", 48, 52, (c) => {
      c.fillStyle = "rgba(0,0,0,.5)"; c.fillRect(5, 6, 40, 44);
      c.fillStyle = "#2b2140"; c.fillRect(2, 2, 40, 44);
      c.fillStyle = "#3d2e5a"; c.fillRect(5, 5, 16, 38); c.fillRect(23, 5, 16, 38);
      c.fillStyle = "rgba(255,255,255,.12)"; c.fillRect(5, 5, 16, 2); c.fillRect(23, 5, 16, 2);
      c.fillStyle = "#d9a44a"; c.fillRect(19, 22, 2, 6); c.fillRect(27, 22, 2, 6);
    });

    // Cahaya hijau pintu keluar yang terbuka
    makeTex(scene, "exitOpen", T, T, (c) => {
      c.fillStyle = radial(c, T / 2, T / 2, T * 0.8, [[0, "rgba(61,220,151,.65)"], [1, "rgba(61,220,151,0)"]]);
      c.fillRect(0, 0, T, T);
    });
  }

  // Lantai: batu gelap dengan papan kecil dan bintik. Warna sedikit berbeda per petak.
  function drawFloor(c, px, py, T, h) {
    const base = h % 3 === 0 ? [36, 29, 43] : [32, 26, 39];
    c.fillStyle = `rgb(${base[0]},${base[1]},${base[2]})`;
    c.fillRect(px, py, T, T);
    const step = T / 4;
    for (let p = 0; p < 4; p++) {
      c.fillStyle = "rgba(0,0,0,.35)";
      c.fillRect(px, py + p * step + step - 1, T, 1);
      c.fillStyle = `rgba(255,255,255,${0.025 + (p % 2) * 0.02})`;
      c.fillRect(px, py + p * step, T, step - 1);
    }
    for (let i = 0; i < 6; i++) {
      const sx = px + ((h >> (i * 3)) % T), sy = py + ((h >> (i * 2 + 1)) % T);
      c.fillStyle = "rgba(0,0,0,.25)";
      c.fillRect(sx, sy, 1 + (i % 2), 1);
    }
  }

  function drawWall(c, px, py, T, h) {
    c.fillStyle = "#2a1f1c";
    c.fillRect(px, py, T, T);
    const rowH = T / 4, brickW = T / 2;
    for (let r = 0; r < 4; r++) {
      const off = (r % 2) * (brickW / 2);
      for (let k = -1; k < 3; k++) {
        const sh = 0.7 + ((hash(k + r * 7, r + h) % 40) / 100);
        c.fillStyle = `rgb(${Math.round(78 * sh)},${Math.round(50 * sh)},${Math.round(42 * sh)})`;
        c.fillRect(px + k * brickW + off + 1, py + r * rowH + 1, brickW - 2, rowH - 2);
      }
    }
    c.fillStyle = "rgba(255,255,255,.07)";
    c.fillRect(px, py, T, 2);
    c.fillStyle = "rgba(0,0,0,.4)";
    c.fillRect(px, py + T - 2, T, 2);
  }

  // Bayangan tepi di lantai yang bersebelahan dengan dinding
  function edgeShade(c, px, py, T, rows, x, y) {
    const isWall = (xx, yy) => (rows[yy] && rows[yy][xx] === "#");
    const shade = (x0, y0, w, h, x1, y1, x2, y2) => {
      const grad = c.createLinearGradient(x1, y1, x2, y2);
      grad.addColorStop(0, "rgba(0,0,0,.55)");
      grad.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = grad;
      c.fillRect(x0, y0, w, h);
    };
    if (isWall(x, y - 1)) shade(px, py, T, T * 0.4, 0, py, 0, py + T * 0.4);
    if (isWall(x, y + 1)) shade(px, py + T * 0.6, T, T * 0.4, 0, py + T, 0, py + T * 0.6);
    if (isWall(x - 1, y)) shade(px, py, T * 0.3, T, px, 0, px + T * 0.3, 0);
    if (isWall(x + 1, y)) shade(px + T * 0.7, py, T * 0.3, T, px + T, 0, px + T * 0.7, 0);
  }

  // Bake seluruh peta jadi satu tekstur besar. rows adalah peta mentah (map.js).
  function buildMap(scene, rows, T) {
    const cols = rows[0].length, R = rows.length;
    return makeTex(scene, "bgmap", cols * T, R * T, (c) => {
      for (let y = 0; y < R; y++) {
        for (let x = 0; x < cols; x++) {
          const ch = rows[y][x], px = x * T, py = y * T, h = hash(x, y);
          if (ch === "#") {
            drawWall(c, px, py, T, h);
          } else {
            drawFloor(c, px, py, T, h);
            if (ch === "D") {
              c.fillStyle = "#4a2f1e";
              c.fillRect(px + T * 0.1, py + T * 0.38, T * 0.8, T * 0.24);
              c.fillStyle = "rgba(255,255,255,.10)";
              c.fillRect(px + T * 0.1, py + T * 0.38, T * 0.8, 2);
              c.fillStyle = "#2c1a10";
              c.fillRect(px + T * 0.1, py + T * 0.6, T * 0.8, 2);
            } else if (ch === "X") {
              // Pintu depan terkunci: rantai dan garis peringatan
              c.fillStyle = "#5a0f1a";
              c.fillRect(px + 2, py + 2, T - 4, T - 4);
              c.fillStyle = "rgba(215,38,61,.55)";
              for (let k = -T; k < T; k += 10) {
                c.beginPath();
                c.moveTo(px + k, py + T); c.lineTo(px + k + 6, py + T); c.lineTo(px + k + T + 6, py); c.lineTo(px + k + T, py);
                c.closePath(); c.fill();
              }
            }
            edgeShade(c, px, py, T, rows, x, y);
          }
        }
      }
    });
  }

  window.KosanTiles = { buildIcons, buildMap, makeTex, radial };
})();
