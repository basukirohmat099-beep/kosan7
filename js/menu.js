/* Navigasi layar: Peringatan -> Utama -> (Main | Cara Main | Pengaturan | Tentang). Pengaturan disimpan di localStorage. */
(function () {
  "use strict";

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const SET_KEY = "kosan7.settings";
  const BEST_KEY = "kosan7.best";
  const DEF = { sfx: 0.9, amb: 0.5, shake: true };

  function load() {
    try { return Object.assign({}, DEF, JSON.parse(localStorage.getItem(SET_KEY) || "{}")); }
    catch (e) { return Object.assign({}, DEF); }
  }
  let settings = load();
  function save() { try { localStorage.setItem(SET_KEY, JSON.stringify(settings)); } catch (e) {} }
  function applyAudio() { if (window.KosanAudio) window.KosanAudio.setVolumes(settings.sfx, settings.amb); }

  window.KosanSettings = { get: () => settings };

  const fmt = (s) => String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(Math.floor(s % 60)).padStart(2, "0");

  /* ---------- KARAKTER DI LAYAR UTAMA ---------- */
  const canvas = $("#homeCanvas");
  const hctx = canvas.getContext("2d");
  let homeOn = false, homeT = 0, introT = 0, lastT = 0;

  function resizeHome() {
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    hctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function drawHome(now) {
    if (!homeOn) return;
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    homeT += dt;
    introT = Math.min(1, introT + dt * 1.1);
    const ease = 1 - Math.pow(1 - introT, 3);

    const w = canvas.clientWidth, h = canvas.clientHeight;
    hctx.clearRect(0, 0, w, h);

    const H = h * 0.7;
    const groundY = h * 0.92;

    // Lingkaran warna di belakang karakter
    const halo = hctx.createRadialGradient(w * 0.34, groundY - H * 0.5, 10, w * 0.34, groundY - H * 0.5, H * 0.8);
    halo.addColorStop(0, "rgba(255,214,10,.45)");
    halo.addColorStop(1, "rgba(255,214,10,0)");
    hctx.fillStyle = halo;
    hctx.beginPath(); hctx.arc(w * 0.34, groundY - H * 0.5, H * 0.8, 0, Math.PI * 2); hctx.fill();

    // Lantai
    hctx.fillStyle = "rgba(0,0,0,.35)";
    hctx.beginPath(); hctx.ellipse(w * 0.34, groundY, H * 0.32, H * 0.06, 0, 0, Math.PI * 2); hctx.fill();

    // Hantu mengintip dari kanan (sedang tidur)
    const gH = H * 0.7;
    window.KosanArt.drawGhost(hctx, w * 0.74, groundY - gH * 0.5, gH, { t: homeT, state: "sleep" });

    // Karakter masuk dari kiri, lalu berjalan di tempat
    const x = w * 0.34 - (1 - ease) * w * 0.45;
    window.KosanArt.drawPlayer(hctx, x, groundY - H * 0.5, H, { view: "down", phase: homeT * 5, flash: true, t: homeT });

    requestAnimationFrame(drawHome);
  }

  function startHome() {
    if (homeOn) return;
    homeOn = true;
    introT = 0;
    lastT = performance.now();
    resizeHome();
    requestAnimationFrame(drawHome);
  }

  function stopHome() { homeOn = false; }

  /* ---------- NAVIGASI ---------- */

  function bestUpdate() {
    const b = Number(localStorage.getItem(BEST_KEY)) || 0;
    $("#homeBest").textContent = b ? `Waktu terbaik: ${fmt(b)}` : "Belum ada waktu terbaik";
  }

  function show(name) {
    $$("[data-screen]").forEach((el) => { el.hidden = el.dataset.screen !== name; });
    if (name === "home") { bestUpdate(); startHome(); } else { stopHome(); }
    if (name === "settings") fillSettings();
  }

  function hideAll() {
    $$("[data-screen]").forEach((el) => { el.hidden = true; });
    stopHome();
  }

  function fillSettings() {
    $("#setSfx").value = Math.round(settings.sfx * 100);
    $("#setSfxVal").textContent = Math.round(settings.sfx * 100);
    $("#setAmb").value = Math.round(settings.amb * 100);
    $("#setAmbVal").textContent = Math.round(settings.amb * 100);
    $("#setShake").checked = !!settings.shake;
    $("#resetMsg").textContent = "";
  }

  window.KosanMenu = {
    show,
    showHome: () => show("home"),
    hideAll
  };

  $("#btnMengerti").addEventListener("click", () => show("home"));
  $("#btnMain").addEventListener("click", () => { hideAll(); window.KosanGame.start(); });
  $("#btnHowHome").addEventListener("click", () => show("how"));
  $("#btnSettingsHome").addEventListener("click", () => show("settings"));
  $("#btnAboutHome").addEventListener("click", () => show("about"));
  $$("[data-back]").forEach((b) => b.addEventListener("click", () => show("home")));

  $("#setSfx").addEventListener("input", (e) => {
    settings.sfx = Number(e.target.value) / 100;
    $("#setSfxVal").textContent = e.target.value;
    save(); applyAudio();
  });
  $("#setAmb").addEventListener("input", (e) => {
    settings.amb = Number(e.target.value) / 100;
    $("#setAmbVal").textContent = e.target.value;
    save(); applyAudio();
  });
  $("#setShake").addEventListener("change", (e) => { settings.shake = e.target.checked; save(); });
  $("#resetBest").addEventListener("click", () => {
    localStorage.removeItem(BEST_KEY);
    $("#resetMsg").textContent = "Waktu terbaik sudah dihapus.";
  });

  window.addEventListener("resize", resizeHome);
  applyAudio();
  show("warn");
})();
