# Porting Arcade ke web

Sumber: `/Users/bryansianturi/code/arcade-app`, branch `redesign`, **commit `f4e3cff`**
(2026-11-29). Arah desain versi web ada di CLAUDE.md.

## 1. Keputusan awal

| Keputusan | Akibat |
|---|---|
| Puzzle harian boleh berbeda dari versi Python | PRNG ber-seed sendiri (mis. mulberry32), seed dari hash sinkron `arcade-daily:<id>:<tanggal lokal>`. Hasil tetap sama untuk semua pemain pada tanggal yang sama. |
| Data simpanan lama tidak dimigrasi | Tidak ada pembaca format lama. |
| Kunci `localStorage` berprefiks `arcade-web:` | Origin GitHub Pages sama dengan versi lama (yang memakai `arcade/`), jadi tidak bertabrakan. |

## 2. Fitur framework

| Fitur lama | Di web | Status |
|---|---|---|
| Plugin: folder + manifest, auto-discovery | `import.meta.glob`; validasi oleh TypeScript dan satu tes | Port |
| Launcher: Favorites, Recently played, rak kartrid | Konsol untuk app terakhir dimainkan; favorit di depan rak; tiap app tampil sekali | Selesai, diubah |
| Tab All / Games / Tools, cari sambil mengetik | Sama. `Tab` kembali ke fungsi fokus browser; kategori dipindah dengan panah pada tablist | Port, diubah |
| Navigasi keyboard di launcher, `Ctrl+D` favorit | Panah antar kartu; `preventDefault` agar tidak membuat bookmark | Port |
| Bar deskripsi di bawah (hover) | Desktop sama; di HP deskripsi tampil di kartu | Port, diubah |
| Achievement + toast + layar Achievements | Sama | Port |
| Statistik: sesi, waktu main, terakhir dimainkan | Hitung hanya saat tab terlihat dan tidak dijeda; simpan tiap 30 dtk dan saat `pagehide` | Port |
| High Scores global, per varian | Sama | Port |
| Daily challenge + streak | PRNG baru (lihat §1) | Port |
| Replay terbaik (Snake, Star Siege) | Seed + input + fixed step 1/120 dtk | Port |
| Simpan dan lanjutkan game | Tulis saat keadaan berubah | Port |
| Menu jeda (Resume / Restart / Back to menu) | `<dialog>`; tombol jeda di layar untuk sentuh | Port |
| Jeda otomatis saat fokus hilang (game) | `visibilitychange` dan `blur` | Port |
| Isolasi crash | `<svelte:boundary>` untuk render, plus `try/catch` di loop game dan handler | Port |
| Tema gelap/terang | CSS custom properties; pilihan awal dari `prefers-color-scheme` | Port |
| Animasi transisi (bisa dimatikan) | CSS; hormati `prefers-reduced-motion` | Port |
| Kontrol bersama yang bisa di-remap | Peta aksi di atas `KeyboardEvent.code` | Selesai, dengan layar Controls |
| Gamepad | Gamepad API (polling per frame) | Selesai |
| Reset high scores | Tombol dengan konfirmasi | Port |
| Mode developer, overlay, F5 hot reload | Vite HMR dan devtools browser | Dibuang |
| Ukuran jendela, F11 | Milik browser; versi web lama juga menyembunyikannya | Dibuang |
| Screenshot F12 | F12 milik devtools; versi web lama juga tidak punya | Dibuang |
| `arcade.log` dan peringatan app gagal dimuat | Konsol; app rusak menggagalkan build | Dibuang |
| Peringatan "progress tidak tersimpan" | Toast bila `localStorage` diblokir atau penuh | Port |
| Clipboard | `navigator.clipboard.writeText` | Port |

## 3. Padanan web untuk `core/`

| Lama | Baru | Catatan |
|---|---|---|
| `base_app.py` | Tipe `AppContext` lewat `useApp()` | `submitScore`, `bestScore`, `data`, `unlock`, `daily`, `input`, `pause`, `exit`; `format_score` ikut. `on_enter`/`on_exit` → `onMount`/`onDestroy`; Restart = pasang ulang komponen |
| `manifest.py` | Tipe `Manifest` + tes manifest | `min_framework`, `version`, `author` tidak diperlukan (semua app satu build) |
| `registry.py` | `registry.ts` dengan `import.meta.glob` | Hot reload digantikan HMR |
| `app_host.py` | `AppHost.svelte` | Jeda, restart, statistik, crash |
| `scene_manager.py` | Router hash (`#/`, `#/app/<id>`, `#/settings`) | Tombol Back browser bekerja; tidak butuh konfigurasi server di Pages |
| `services.py` | Modul/`context` Svelte | |
| `storage.py` | `storage.ts` | JSON di `localStorage`; cadangan memori; data rusak dianggap kosong. Dokumen: `scores`, `settings`, `apps/<id>`, `achievements`, `stats`, `favorites`, `input`, `replays/<id>`, `daily/<id>` |
| `settings.py` | `settings.ts` | Validasi per field tetap |
| `achievements.py` | `achievements.ts` | Id tak dikenal diabaikan dengan peringatan |
| `stats.py` | `stats.ts` | `format_duration`, `format_ago` ikut |
| `favorites.py` | `favorites.ts` | |
| `daily.py` | `daily.ts` | Simpan maksimal 400 hari; tanggal lokal, bukan UTC |
| `replay.py` | `replay.ts` | `FixedStep`, `Recorder`, `Player`, `ReplayStore` |
| `input.py` | `input.ts` | Aksi up/down/left/right/action/pause, status ditahan, lepas semua saat blur, abaikan saat mengetik atau dengan Ctrl/Cmd/Alt, `preventDefault` agar panah/spasi tidak menggulir |
| `gamepad.py` | `gamepad.ts` (bila dipertahankan) | Dead zone dan histeresis sama |
| `theme.py` | `tokens.css` | Nilai di CLAUDE.md |
| `canvas.py`, `gfx.py`, `display.py` | `canvas.ts` | `devicePixelRatio`, `ResizeObserver`, ukuran logis per game, pemetaan koordinat pointer. API Canvas 2D dipakai langsung, tanpa lapisan tiruan `pygame.draw` |
| `draw.py` | CSS (bayangan, sudut, teks, ellipsis) | Sisanya (`thick_line`, `ring_arc`) sudah ada di Canvas 2D. Ikon jadi SVG |
| `toasts.py` | `Toasts.svelte` dengan `aria-live` | Maksimal 4, 3,2 dtk |
| `background.py`, `web.py` | Web Worker | Batalkan pencarian dengan `terminate()`; batas pikir 1,5 dtk tidak diperlukan lagi |
| `clipboard.py` | `navigator.clipboard` | Kembalikan sukses/gagal |
| `screenshots.py`, `devtools.py`, `logging_setup.py`, `paths.py` | Tidak ada | Lihat §2 |
| `widgets/button, toggle, slider, text_input, label` | `<button>`, checkbox switch, `<input type="range">`, `<input>`, teks | Elemen asli yang diberi gaya |
| `widgets/segmented` | Grup radio bergaya | |
| `widgets/card` | `Cartridge.svelte` | |
| `widgets/menu`, `replay_banner` | `Dialog.svelte`, `Keycap.svelte`, `ReplayBanner.svelte` | |
| `widgets/grid`, `widgets/base` | CSS grid, CSS hover/focus | |
| `screens/*.py` | `src/screens/*.svelte` | `controls` bergantung pada keputusan remap |
| `main.py`, `tools/build_web.py` | `main.ts`, `vite build` + GitHub Actions | `base: './'` |

Tes framework (`test_storage`, `test_stats`, `test_daily`, `test_replay`, `test_achievements`,
`test_input`, `test_manifest`, `test_registry`, `test_launcher`, `test_apps_smoke`) diport bersama
modulnya. `test_canvas`, `test_widgets`, `test_devtools`, `test_screenshots`, `test_web`, dan
sebagian `test_framework` sebagian besar menguji hal yang tidak ada lagi; periksa satu per satu.
`test_apps_smoke` menjadi smoke test Playwright untuk setiap app di registry.

## 4. Risiko lintas app

1. **Bit di atas 32.** Operator bit JavaScript 32-bit. `switchboard.solve` memakai mask 37 bit pada
   papan 6×6: pakai array atau `BigInt`. Periksa app lain saat diport.
2. **Semantik Python.** `%` negatif, `//`, `round()` ke genap, set/dict berkunci tuple, kesetaraan
   dataclass, `deque`, `heapq` (urutan seri memengaruhi jumlah kunjungan di visualizer).
3. **PRNG berbeda.** Tes yang bergantung pada seed (bot Rooftop Dash dan Updraft, statistik Fleet
   Strike, simulasi Paddle Duel) bisa berubah hasil.
4. **Desimal.** Calculator dan Unit Converter butuh `Decimal` 34 digit; JavaScript tidak punya.
5. **Tes tercampur UI.** Ada sekitar 535 fungsi tes (parametrize memperbanyaknya); sekitar 50
   memakai `app_context` dan memanggil `app.py`. Yang ini tidak bisa diterjemahkan lurus.
6. **Layar HP.** Semua tata letak lama dipatok 1280×720. UI harus dirancang ulang, bukan diskalakan.
7. **Sentuh.** Sebagian besar game aksi dirancang untuk keyboard; 9 app memakai klik kanan.
8. **Warna app di luar area main.** Layar lama High Scores, Stats, Achievements, dan toast memakai
   `accent` app; aturan baru melarangnya.
9. **Sampul.** Hanya 7 app punya `draw_cover` (checkers, chess, rooftop_dash, snake, star_siege,
   typing_test, updraft); 34 lainnya memakai ikon yang direntangkan. Di web semua 41 digambar
   sebagai label SVG baru (lihat CLAUDE.md), pekerjaan desain terbesar.
10. **Kontras.** Sebagian token di bawah 4,5:1 untuk teks: terang `success` 3,9 dan `warning` 3,8
    (di `bg`), `danger` 4,4 (di `bg`), `accent-ink` 4,4 (di `surface-alt`); gelap `danger` 4,4 (di
    `surface`), teks putih di atas `danger` 3,9.

## 5. Daftar 41 app

Tingkat: **M** mudah, **S** sedang, **B** berat. Ini perkiraan dari ukuran kode, impor, nama tes,
dan README; hanya calculator, chess, dan snake yang dibaca penuh. Kolom baris = `logic.py` /
`app.py`. Kolom tes = jumlah fungsi tes.

### Game (29)

| id | Tingkat | Baris | Tes | Risiko utama |
|---|---|---|---|---|
| 2048 | S | 131/321 | 12 | Animasi geser/gabung; swipe; lanjutkan game |
| brick_blitz | S | 276/281 | 13 | Tumbukan sub-step; area lebar di HP tegak |
| checkers | B | 286/508 | 12 | Mesin di Worker; lompatan berantai; animasi |
| chess | B | 632/627 | 14 | Perft; mesin di Worker dengan riwayat pengulangan; drag; pilihan promosi; bidak vektor |
| crate_keeper | S | 242/430 | 11 | 15 level JSON; solver BFS di tes bisa lambat; kontrol sentuh |
| echo_pads | M | 98/273 | 6 | Pewaktuan urutan |
| firefly | B | 458/467 | 15 | AI empat musuh; gerak per petak; swipe |
| five_letters | M | 185/331 | 11 | Daftar kata ±78 KB (muat saat dibuka); keyboard layar di HP |
| fleet_strike | S | 177/469 | 7 | Drag dan rotasi kapal di sentuh; dua papan 10×10 di layar sempit; tes statistik |
| four_in_a_row | S | 200/358 | 12 | Negamax kedalaman 7 di Worker |
| hangman | M | 106/294 | 6 | Gambar kapur |
| memory_match | M | 83/346 | 6 | 12 simbol vektor; animasi balik |
| minesweeper | S | 135/308 | 12 | Klik kanan dan chord di sentuh; papan Hard di HP |
| nonogram | S | 239/404 | 8 | Solver baris; drag cat; 15×15 di HP |
| paddle_duel | S | 222/294 | 12 | Dua pemain: dua zona sentuh; simulasi CPU |
| reaction_test | M | 124/311 | 8 | Pakai `event.timeStamp`; latensi sentuh |
| rooftop_dash | B | 303/364 | 9 | Fisika dan generator; tes bot; parallax |
| skyhop | M | 154/219 | 9 | Fixed step |
| sliding_tiles | M | 100/252 | 5 | Animasi |
| snake | S | 117/439 | 15 | Pilot replay; swipe; interpolasi |
| solitaire | B | 198/625 | 10 | Drag tumpukan; keyboard penuh; 7 kolom di 360 px; kartu vektor |
| stackfall | B | 243/364 | 17 | Wall kick, lock delay, auto-repeat; kontrol sentuh |
| star_siege | B | 385/506 | 17 | Replay deterministik; banyak entitas; kontrol sentuh |
| sudoku | S | 292/481 | 14 | Generator solusi unik (bisa perlu Worker); daily; catatan |
| switchboard | M | 107/267 | 6 | Mask > 32 bit (§4.1) |
| tictactoe | M | 145/312 | 10 | Tidak ada yang menonjol |
| typing_test | S | 178/360 | 10 | Keyboard virtual HP: komposisi, autocorrect |
| updraft | S | 181/276 | 6 | Generator terjangkau; tes bot; area tegak |
| void_drift | B | 459/434 | 17 | Fisika torus; 4 input serentak di sentuh |

### Alat (12)

| id | Tingkat | Baris | Tes | Risiko utama |
|---|---|---|---|---|
| algo_visualizer | B | 306/594 (+`pathfinding`, `sorting`) | 12 | Plugin generator; heap; gambar dinding di sentuh; sampai 630 langkah/dtk |
| calculator | S | 105/198 (+`parser`) | 10 | `Decimal`; format dan pesan galat harus sama |
| color_picker | S | 130/425 | 7 | Kotak SV di canvas; `colorsys` ditulis ulang; clipboard |
| dice_roller | S | 197/631 | 8 | Animasi gulir dan koin |
| focus_timer | M | 167/337 | 8 | Jam dinding; tab latar diperlambat |
| game_of_life | S | 193/406 | 13 | Parser RLE; gambar di sentuh; 88×58 di HP |
| mandelbrot | S | 170/372 | 10 | Worker; cubit untuk zoom |
| notes | M | 130/397 | 8 | Urut ulang yang aksesibel |
| password_generator | M | 134/337 | 8 | `crypto.getRandomValues` tanpa bias modulo; jangan simpan riwayat |
| spin_wheel | S | 107/517 | 7 | Pilih pemenang dulu, lalu animasi; hapus tanpa hover |
| unit_converter | S | 175/251 | 6 | `Decimal`; format ribuan dan notasi ilmiah |
| world_clock | B | 240/655 | 11 | `Intl` menggantikan `zoneinfo`; waktu lokal zona → instan saat DST; fallback offset lama tidak diperlukan |

`_template` diport sebagai `src/apps/_template/`.

## 6. Urutan yang diusulkan

1. Penyiapan: Vite, Svelte, TypeScript strict, lint, Vitest, Playwright, token, font, CI.
2. Framework inti beserta tesnya, `_template`, launcher.
3. Pilot: calculator (alat), snake (game real-time, replay), chess (Worker, drag, simpan). Tinjau
   kontrak app setelah ketiganya, sebelum app lain. Bersamaan, sampul percobaan: chess, snake,
   sudoku, calculator, world_clock, star_siege. Arah desain dinilai di sini.
4. Sisa app: M, lalu S, lalu B.
5. Layar sisanya, smoke test semua app, publikasi Pages.

Status 2026-12-01: tahap 1 sampai 5 selesai. Calculator, Chess, dan Snake sudah diport. Layanan
framework lengkap: skor, achievement, toast, statistik, waktu main, daily, replay, favorit, dan
"recently played", dengan layar High scores, Achievements, dan Stats (dibuka lewat "Records") serta
reset high scores. Sudoku, Star Siege, dan World Clock masih `unfinished`.
Belum: sampul 35 app lain, badge skor di kartrid, dan animasi sampul membesar (View Transitions).
Daily belum dipakai app mana pun sampai Sudoku diport.

Diperbaiki sebelum melanjutkan ke app lain (temuan tahap 4):

1. Font TTF adalah 90% unduhan awal: ubah ke WOFF2 dan subset Latin.
2. Kerangka tata letak game (status, area main, panel; tegak dan mendatar) menggantikan angka
   `--chrome-height` dan media query per app.
3. `app.onKey` untuk tombol khusus app (sudah menyaring jeda, modifier, fokus, popover).
4. Pembungkus Worker untuk pencarian AI (jeda minimum, ditahan saat dijeda, batal, galat).
5. Komponen kartu di area main, dan posisi pointer dari `GameCanvas`.
6. Tes Playwright WebKit; bintang favorit minimal 44 px.

## 7. Keputusan lanjutan (diterima 2026-11-29)

1. **Acuan:** commit `f4e3cff`.
2. **Game grid atau teks** (2048, sudoku, minesweeper, nonogram, five_letters, hangman,
   typing_test, memory_match, sliding_tiles, switchboard, tictactoe, solitaire): HTML/SVG, demi
   aksesibilitas, fokus keyboard, dan tata letak HP. 17 game lainnya Canvas.
3. **Grafik di alat:** Canvas atau SVG, hanya di area grafisnya.
4. **Remap tombol dan gamepad:** semula tahap akhir; dikerjakan di tahap 2 atas permintaan. Layar
   untuk mengubah tombol belum ada.
5. **Dibuang:** mode developer, ukuran jendela/F11, screenshot, log.
6. **Dependensi:** `decimal.js` untuk calculator dan unit_converter.
7. **Kontras:** token lama untuk isian dan garis; varian khusus teks (nilai di CLAUDE.md).
8. **Orientasi HP:** tiap game menentukan ukuran area main; game lebar menyarankan lanskap tanpa
   memaksa.
9. **Repo GitHub:** `arcade-web`; versi lama tetap online.
