# arcade-web

Penulisan ulang web dari aplikasi Python/pygame "Arcade": 41 app (29 game, 12 alat).
Rencana, padanan framework, dan daftar app ada di [docs/PORTING.md](docs/PORTING.md).

**Stack:** TypeScript (strict), Vite, Svelte, Vitest, Playwright, build statis ke GitHub Pages
(repo `arcade-web`, `base: './'`; versi lama tetap online). Satu-satunya dependensi runtime yang
sudah disetujui di luar Svelte: `decimal.js` (calculator, unit_converter). TypeScript ditahan di
6.0 sampai `svelte-check` dan `typescript-eslint` mendukung 7. Setiap `.svelte` memakai
`<script lang="ts">`.

## Teknik tampilan

| Bagian | Teknik |
|---|---|
| Game grid atau teks: 2048, sudoku, minesweeper, nonogram, five_letters, hangman, typing_test, memory_match, sliding_tiles, switchboard, tictactoe, solitaire | HTML/SVG |
| Game lainnya (17) | Canvas 2D |
| Alat | HTML/CSS; Canvas atau SVG hanya di area grafisnya |
| Semua UI di luar area main | HTML/CSS |

Tiap game menentukan ukuran area mainnya sendiri (tidak dipatok 1280×720). Game lebar
menyarankan lanskap di HP tanpa memaksanya.

## Repo lama: baca saja

`/Users/bryansianturi/code/arcade-app` (branch `redesign`) adalah referensi.

- Jangan mengubah, commit, checkout, stash, atau menjalankan apa pun yang menulis di sana
  (termasuk `pytest` dan `python main.py`, yang membuat cache).
- Acuannya commit `f4e3cff`. Bila repo lama sudah berubah sejak itu, beri tahu saya.

## Struktur

```
src/
  apps/<id>/
    manifest.ts      metadata dan achievement (padanan app.toml)
    logic.ts         aturan murni: tanpa DOM, tanpa Svelte
    logic.test.ts    port dari tests/test_<id>.py
    App.svelte       UI dan input
    Cover.svelte     seni sampul kartrid (wajib)
  apps/_template/    contoh untuk disalin (tidak tampil di launcher)
  framework/         storage, skor, achievement, statistik, input, dialog, token, registry
  screens/           launcher, settings, high scores, achievements, stats
e2e/                 smoke test Playwright
```

- `<id>` sama dengan `id` di manifest dan di repo lama. Satu pengecualian nama folder lama:
  `apps/twenty48` menjadi `src/apps/2048/`.
- Jangan ganti `id` app atau achievement: keduanya kunci simpanan.
- File tambahan (parser, solver, data kata, level, worker) tinggal di folder app itu.
- App hanya mengimpor dari foldernya sendiri dan `src/framework/`. Tidak dari app lain atau
  `screens/`.

### logic.ts

- Tidak memakai `window`, `document`, `localStorage`, timer, atau Svelte.
- Acak, waktu, dan penyimpanan disuntikkan sebagai argumen. Tidak ada `Math.random()` atau
  `Date.now()` di dalamnya. Pakai PRNG ber-seed dari framework.
- Pencarian berat (AI, render fraktal) jalan di Web Worker yang memanggil logika murni.

### Registry

**Menambah app tidak boleh menyentuh launcher** atau file lain di luar folder app. Registry
menemukan app dengan `import.meta.glob` atas `src/apps/*/manifest.ts`; `App.svelte` dimuat saat
dibuka. Folder berawalan `_` tidak tampil di launcher tetapi bisa dibuka lewat URL
(`#/app/template`). Satu tes memvalidasi semua manifest: `id` cocok dengan folder (tanpa `_`) dan
unik, field lengkap, punya `Cover.svelte`, game punya 2–4 achievement (template dikecualikan). Tes yang sama
memeriksa bahwa app yang selesai membuka semua achievement-nya, dengan `unlock('id')` tertulis
langsung di kode.

App yang sudah tampil di rak tetapi belum diport memakai `unfinished: true` di manifest dan belum
punya `App.svelte`; hapus tanda itu saat app-nya selesai.

Sampul dibuat dengan `CoverLabel` (viewBox 200×120, momen di atas y = 100, dua garis cetak di
bawah, 3–4 warna).

### Kontrak app (`src/framework/app.ts`)

Mulai dari salinan `src/apps/_template/`.

- `const app = useApp()` saat komponen dibuat: `paused`, `pause`, `exit`, `onAction`, `onRestart`,
  `held`, `keyLabel`, `dark`, `motion`, `submitScore`, `bestScore`, `unlock`, `bestReplay`,
  `offerReplay`, `daily`, `load`, `save`.
- Skor, achievement, statistik, dan waktu main tampil sendiri di layar Records; app cukup
  memanggil layanan di atas. Statistik dicatat oleh host, tanpa kode di app.
- Replay hanya benar bila semua acak berasal dari satu seed dan simulasi maju per langkah tetap.
  Setiap game ber-replay punya tes rekaman acuan (lihat `apps/snake/replay.test.ts`); bila aturan
  atau PRNG berubah, replay lama harus dibuang lewat `replaysDoc.version`.
- Alur game (layar mulai, jeda, selesai, replay) ada di `session.ts` tanpa DOM, yang menerima
  layanan sebagai argumen; contohnya `apps/snake/`.
- Sentuh: `TouchPad`, dan `swipe` untuk game yang diarahkan di area main.
- `onAction` mengembalikan `true` hanya bila aksi dipakai; `pause` yang tidak dipakai membuka menu.
- Tanpa `onRestart`, Restart memasang ulang komponen.
- Loop memakai `useLoop` (fixed step, berhenti saat dijeda). Canvas memakai `GameCanvas`.
- Simpanan lewat `Doc<T>`: naikkan `version` bila bentuknya berubah, dan validasi di `parse`.
- Manifest yang menerima ketikan memakai `textInput: true`.
- Komponen bersama ada di `src/framework/ui/`; pakai itu sebelum membuat yang baru.

## Cara memport satu app

1. Baca `app.toml`, `logic.py`, `app.py`, dan `tests/test_<id>.py` di repo lama.
2. **Port tesnya lebih dulu** ke Vitest, dengan nama tes yang mengikuti aslinya. Jalankan, lihat
   gagal.
3. Tulis `logic.ts` sampai tes lulus.
4. Tulis manifest, UI, dan sampul. Tambah tes untuk perilaku di `app.py` (simpan, lanjutkan,
   skor, achievement, input). Perilaku yang perlu dites dipindah ke modul tanpa DOM di folder app.
5. Coba di browser: desktop, lebar HP dengan sentuh, keyboard saja, tema gelap dan terang.

Jangan melonggarkan assert agar lulus. Tes yang khusus Python/pygame atau bergantung pada urutan
acak Python boleh diadaptasi atau dibuang, dengan komentar yang menyebut alasannya. Tes statistik
dan tes bot yang gagal karena PRNG baru: periksa dulu apakah itu bug, baru ubah seed atau ambang.

## Gaya desain: rak kartrid game

- Permukaan netral: grafit (gelap) atau terang. **Satu aksen amber.**
- Warna khas app (`accent` di manifest) **hanya** di sampul kartrid dan area main. Daftar skor,
  statistik, toast, tombol, dan dialog memakai token netral dan amber.
- Judul: Bricolage Grotesque SemiBold. Lainnya: Inter 400/500/600/700. Font di-host sendiri,
  sertakan berkas lisensi OFL.
- Gerigi kartrid di kartu launcher dan dialog: tiga garis 44×2 px, jarak 4 px, 8 px dari tepi atas,
  di tengah. Harus jelas terlihat di kedua tema.
- Sentence case. Tanpa label huruf kapital semua.
- Petunjuk tombol memakai keycap (`<kbd>`) dengan keterangan, bukan teks yang dipisah "·". Di
  perangkat sentuh tanpa keyboard, ganti dengan petunjuk sentuh atau sembunyikan.
- Pakai token CSS, jangan warna literal di UI.

### Arah desain (agar tidak generik)

Karakter: seperti benda fisik, meriah di sampul, tenang di sekitarnya. Dunianya kotak kartrid,
label cetak, dan buku manual game. Tampilan lama hanya acuan fitur, bukan acuan tata letak.

- **Sampul** adalah label SVG yang menampilkan momen nyata dari app itu (posisi papan, lintasan,
  angka), bukan ikon di kotak warna. Semua label satu sistem cetak: komposisi sama, 3–4 warna.
- **Kartu launcher** bersiluet kartrid: takik, gerigi bertekstur, label yang tampak ditempel.
- **Alat** dibentuk oleh fungsinya, bukan panel di dalam panel pada kolom sempit. Contoh:
  Calculator satu alat dengan riwayat seperti pita kertas; World Clock baris dengan jam sejajar.
- **Area main** mengisi layar, dengan tata letak sendiri per game dan ukuran layar.
- **Layar mulai** menyatu dengan area main. Dialog hanya untuk jeda dan hasil.
- **Petunjuk** tampil di layar mulai atau lewat tombol `?`, tidak terus-menerus di bawah layar.
- **Jenjang teks:** skor dan status besar dengan `tabular-nums`; keterangan seperlunya, tanpa
  teks pengisi untuk keadaan kosong yang sudah jelas.
- **Gerak:** satu animasi menonjol, sampul membesar menjadi layar game (View Transitions API;
  tanpa animasi bila tidak didukung atau `prefers-reduced-motion`). Tidak ada gerak berulang
  hiasan. Gerak yang bagian dari permainan tetap boleh.
- **Hindari:** komponen UI kit tanpa diubah, gradien dan glow di UI, efek kaca, grid bento, ikon
  di setiap judul, emoji.

Bahan yang sudah disetujui, sejauh ini di launcher:

- Tiap baris kartrid berdiri di papan rak.
- Plastik berbintik (`--grain`); label berupa stiker bertepi kertas, berserat halus (`--fibre`),
  sedikit miring. Tekstur harus tetap halus.
- Kontrol adalah tombol fisik: sisi tebal di bawah muka tombol, turun saat ditekan; pilihan yang
  aktif tetap tertekan dengan lampu amber.
- Logo "Arcade" digambar dari bentuk kartrid (`screens/Wordmark.svelte`), tanpa subjudul.
- Kartrid tidak memuat teks pengisi.
- Satu fokus di launcher: app yang terakhir dimainkan berdiri di slot konsol dengan tombol
  Play/Open. Favorit berada di depan rak dengan pembatas kecil. Tiap app tampil satu kali.
- Tombol fisik dipakai lewat kelas `keys` pada wadahnya (`base.css`): sejauh ini launcher, header
  app, dan kartu di area main.

Sampul dikerjakan sebagai percobaan dulu (Chess, Snake, Sudoku, Calculator, World Clock, Star
Siege) beserta launcher. Minta penilaian saya sebelum menggambar sisanya.

### Token (dari `core/theme.py`)

| Token | Gelap | Terang |
|---|---|---|
| `--bg` | `#141415` | `#F4F4F5` |
| `--surface` | `#1B1B1D` | `#FFFFFF` |
| `--surface-alt` | `#252528` | `#EBEBED` |
| `--surface-hover` | `#313135` | `#E0E0E3` |
| `--border` | `#303034` | `#DCDCE0` |
| `--text` | `#EDEDED` | `#171717` |
| `--text-muted` | `#9B9BA1` | `#606066` |
| `--text-on-accent` | `#1C1404` | `#1C1404` |
| `--primary` (isian) | `#F2B234` | `#F2B234` |
| `--accent-ink` (garis, teks, fokus) | `#F2B234` | `#9A6000` |
| `--success` | `#4CC38A` | `#168C46` |
| `--warning` | `#F2B234` | `#B06E00` |
| `--danger` | `#E5484D` | `#D63034` |
| `--shadow` | `rgb(0 0 0 / 47%)` | `rgb(24 24 28 / 16%)` |
| `--overlay` | `rgb(8 8 9 / 71%)` | `rgb(24 24 28 / 47%)` |

Token di atas dipakai untuk isian dan garis. Untuk **teks** pakai varian berikut, yang mencapai
4,5:1 di keempat permukaan:

| Token teks | Gelap | Terang |
|---|---|---|
| `--accent-text` | `#F2B234` | `#8C5700` |
| `--success-text` | `#4CC38A` | `#127339` |
| `--warning-text` | `#F2B234` | `#8D5800` |
| `--danger-text` | `#EB7478` | `#BC2A2E` |
| `--text-on-danger` (di atas `--danger`) | `#1C1404` | `#FFFFFF` |

Spasi 4, 8, 16, 24, 32, 48. Radius 6, 10, 16, pill. Ukuran teks 13, 15, 16, 22, 30, 44
(rem di CSS).

## HP, keyboard, aksesibilitas

- Nyaman dari lebar 360 px sampai desktop. Halaman tidak pernah scroll horizontal.
- Semua input (keyboard, gamepad, sentuh) lewat satu peta aksi (up, down, left, right, action,
  pause) yang bisa dipetakan ulang. App tidak membaca tombol aksi sendiri. Untuk sentuh ada
  `TouchPad`.
- Setiap fungsi bisa dilakukan dengan sentuh **dan** dengan keyboard. Klik kanan dan hover harus
  punya padanan sentuh (mode, tekan lama, atau tombol yang selalu tampak). Target sentuh ≥ 44 px.
- Input pakai Pointer Events; area main memakai `touch-action` yang mencegah scroll saat bermain.
- Canvas dirender tajam sesuai `devicePixelRatio`, diskalakan agar muat. Skor, status, dan kontrol
  berada di HTML.
- Tidak dibuat: mode developer, pengaturan ukuran jendela dan fullscreen, screenshot, file log.
- HTML semantik, tombol asli, label untuk semua input, fokus terlihat, urutan Tab wajar. Dialog
  memakai `<dialog>`. Perubahan status game diumumkan lewat `aria-live`; canvas diberi nama dan
  keterangan.
- Kontras teks WCAG AA. Warna bukan satu-satunya pembeda. Hormati `prefers-reduced-motion`.

## Konten

- Teks UI dalam bahasa Inggris, sama seperti repo lama.
- Game tiruan genre memakai nama dan karya sendiri; pertahankan nama dari repo lama (Stackfall,
  Fleet Strike, Five Letters, dan seterusnya). Jangan memakai nama, aset, atau tata letak khas
  produk aslinya.

## Penyimpanan

- Semua kunci `localStorage` berprefiks **`arcade-web:`** (origin GitHub Pages sama dengan versi
  lama). Hanya lewat modul storage di framework.
- Simpanan rusak, penuh, atau diblokir tidak boleh membuat app mati: anggap kosong dan beri tahu
  pemain.
- Simpan saat keadaan berubah, jangan hanya saat keluar (tab bisa ditutup kapan saja).

## Pemeriksaan dan git

```bash
npm run dev
npm run check       # typecheck + lint (juga: npm run typecheck, npm run lint)
npm test            # Vitest
npm run test:e2e    # Playwright, terhadap hasil build
npm run build
npm run format      # Prettier
```

Pertama kali: `npm ci`, lalu `npx playwright install chromium`.

- **Commit hanya bila lint, typecheck, dan tes lulus.**
- **Jangan push tanpa diminta.**
- Pesan commit **tanpa** baris `Co-Authored-By` atau atribusi Claude apa pun.
- Setelah `git init`, set email repo ini sama dengan repo lama (alamat noreply GitHub) dan
  periksa sebelum commit pertama:

```bash
git config user.email "$(git -C /Users/bryansianturi/code/arcade-app config user.email)"
```
