# Kosan 7

Game horor ringan di browser, tanpa backend dan tanpa file gambar atau suara eksternal. Semua visual dan suara dibuat langsung dengan kanvas dan Web Audio.

## Struktur

    index.html      layar, HUD, dan kontrol sentuh
    css/style.css   gaya neo-brutalism dan glassmorphism
    js/map.js       peta kosan (ubah di sini untuk membuat level baru)
    js/audio.js     suara sintetis (drone, langkah, detak jantung, jumpscare)
    js/game.js      pergerakan, senter, sosok, interaksi, dan layar

## Cara main

- Gerak: WASD atau panah. Di HP, pakai joystick.
- E: ambil catatan atau baterai, nyalakan sakelar, atau bersembunyi di lemari.
- F: nyalakan atau matikan senter.
- P: jeda. M: suara.
- Tujuan: 3 catatan, sakelar utama di lobi, lalu pintu depan.

## Mengubah peta

Simbol di `js/map.js`:
- `#` dinding, `.` lantai, `C` lemari, `D` pintu
- `N` catatan (harus ada 3), `B` baterai, `K` sakelar, `X` pintu depan
- `P` posisi awal kamu, `G` posisi awal sosok
- Semua baris harus punya panjang yang sama.

## Menyesuaikan tensi

Di `js/game.js`, cari nilai berikut:
- Kecepatan sosok saat mengejar: `2.4 + notes * 0.25`
- Jarak deteksi cahaya: `6.5` tile. Jarak deteksi suara: `3.2` tile.
- Lama sosok lupa mengejar: `3.5` detik.
- Konsumsi baterai senter: `1.6` per detik.

## Catatan

- Game ini tidak mengandung darah atau gore. Jumpscare ada, jadi beri peringatan di layar awal.
- Waktu terbaik disimpan di localStorage browser.
