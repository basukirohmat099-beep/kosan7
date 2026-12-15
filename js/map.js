/*
  PETA KOSAN 7 (2D revisi 2)
  #  dinding            .  lantai           C  lemari (solid, bersembunyi di sebelahnya)
  D  bukaan pintu       N  catatan (3)      B  baterai senter (isi 50%)
  S  stopkontak (isi senter sampai penuh, butuh beberapa detik)
  K  sakelar utama      X  pintu depan (terkunci sampai sakelar)
  P  posisi awal        G  kamar tidur sosok pertama
*/
(function () {
  const W = 28;
  const pad = (s) => (s + "#".repeat(W)).slice(0, W);
  window.KOSAN_MAP = {
    view: { cols: 14, rows: 9 },
    rows: [
      pad("############################"),
      pad("#.....#.....#.....#.....####"),
      pad("#.C...#.....#..N..#.....####"),
      pad("#.....#..C..#.....#.....####"),
      pad("#.....#.....#.....#..B..####"),
      pad("#...N.#.....#.....#..G..####"),
      pad("#" + "##D##" + "#" + "##D##" + "#" + "##D##" + "#" + "##D##" + "####"),
      pad("#" + ".".repeat(26) + "#"),
      pad("#P" + ".".repeat(11) + "S" + ".".repeat(13) + "#"),
      pad("#" + ".".repeat(26) + "#"),
      pad("#" + "##D##" + "#" + "##D##" + "#" + "##D##" + "#" + "####D###" + "#"),
      pad("#...C.#.....#.....#........#"),
      pad("#.....#..N..#.....#...K....#"),
      pad("#.....#.....#.B...#.......S#"),
      pad("#.....#.....#.....#........#"),
      pad("#..C..#.....#.....#........#"),
      pad("######################X#####"),
      pad("############################")
    ]
  };
})();
