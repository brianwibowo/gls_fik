# Checklist dan bobot penilaian sesuai Word

Tanggal: 9 Desember 2026. Basis perubahan: commit `d04e07d`. Sumber: dokumen pengguna `Lembar_Penilaian_Progress_Senam_Artistik.docx`, SHA-256 `b76fcc79576a12017d8bd3ec60c854b441fd56243007d8bf5f175aeeea319260`. Dokumen dibaca sebagai data rubric, bukan instruksi untuk menjalankan tindakan lain.

Pengguna meminta semua checklist dan bobot per level mengikuti Word, serta secara eksplisit memilih menghitung ulang report lama. Cakupan rubric adalah enam alat standar pada Level 1–3. Tampilan mengikuti panel penilaian gelap yang sudah ada dan screenshot pengguna. ENERGY 2 / RHYTHM 2 / MOTION 1. Tidak mengubah penilaian menjadi skor parsial atau menambahkan pengurangan execution: status tetap Belum dikuasai dan Sudah dikuasai.

## Isi rubric

| Alat | Level | Butir | Bobot berurutan | Total |
| --- | --- | --- | --- | --- |
| FX | 1 | 6 | 1; 2; 2; 2; 1; 2 | 10 |
| FX | 2 | 8 | 0,5; 0,5; 2; 0,5; 0,5; 2; 2; 2 | 10 |
| FX | 3 | 8 | 0,5; 1; 0,5; 2; 2; 1; 1; 2 | 10 |
| PH | 1 | 1 | 10 | 10 |
| PH | 2 | 1 | 10 | 10 |
| PH | 3 | 1 | 10 | 10 |
| SR | 1 | 6 | 1; 2; 2; 2; 2; 1 | 10 |
| SR | 2 | 7 | 1; 2; 1; 2; 2; 1; 1 | 10 |
| SR | 3 | 8 | 1; 2; 1; 1; 1; 2; 1; 1 | 10 |
| VT | 1 | 1 | 10 | 10 |
| VT | 2 | 1 | 10 | 10 |
| VT | 3 | 1 | 10 | 10 |
| PB | 1 | 5 | 2; 2; 2; 2; 2 | 10 |
| PB | 2 | 5 | 1; 3; 2; 3; 1 | 10 |
| PB | 3 | 5 | 3; 1; 2; 3; 1 | 10 |
| HB | 1 | 5 | 2; 2; 2; 2; 2 | 10 |
| HB | 2 | 5 | 2; 1; 3; 2; 2 | 10 |
| HB | 3 | 6 | 2; 1; 3; 1; 2; 1 | 10 |

Seluruh 80 nama teknik, urutan, dan bobot dicocokkan langsung dengan tabel DOCX menggunakan python-docx. Data backend dan frontend identik byte demi byte. Semua 18 jumlah bobot diperiksa menggunakan Decimal.

Data runtime disimpan pada `backend/internal/curriculum/checklist.json` dan salinan frontend `frontend/src/lib/assessment-curriculum.json`. Backend meng-embed datanya dalam binary, sehingga berkas Word tidak diperlukan pada VPS. Versi rubric adalah `word-2026-12-v1`; revisi rubric berikutnya harus meningkatkan versi ini.

## Perilaku dan migrasi

- Bobot disimpan pada item checklist dan item report melalui kolom numeric `points`. Backend menghitung poin dari bobot item yang dikuasai dan persentase dari poin diperoleh dibagi total bobot.
- Formulir utama, edit report, rekap admin, tracker API, dan PDF memakai bobot masing-masing teknik. Jumlah teknik yang dikuasai tetap ditampilkan, tetapi tidak menjadi dasar pembagian poin.
- Checklist standar mengikuti Word saat create/update video. Admin melihat daftar referensi nama dan bobot pada kategori/level yang dipilih. Kategori khusus di luar rubric tetap dapat mengelola checklist sendiri.
- Startup menyelaraskan checklist standar dan menghitung ulang report lama yang belum memakai versi rubric baru. ID teknik yang cocok dipertahankan, termasuk beberapa variasi istilah lama: `tahan 2 detik`, `2 sec`, `3x`, `Assistant by coach`, dan `From upper arm support`.
- Status dan catatan teknik yang cocok dipertahankan. Teknik baru yang tidak ada pada report lama dimulai sebagai belum dikuasai; teknik yang tidak tercantum dalam Word tidak dihitung dalam rubric baru.
- Untuk VT lama dengan item fase terpisah, satu rangkaian mendapat status dikuasai hanya jika seluruh item fase lamanya dikuasai. Catatan fase digabungkan. Jika gabungan melebihi 2000 karakter, isi tampilan dipangkas dan versi lengkap tetap tersedia pada salinan data awal.
- Keadaan awal report disimpan sebagai JSON pada `athlete_reports.previous_scoring` sebelum penghitungan ulang. Kolom tersebut tidak dikirim melalui API. Migrasi bersifat transaksional dan idempotent berdasarkan `scoring_version`.
- Report yang video atau levelnya sudah tidak dapat dikenali dipertahankan tanpa tebakan bobot.
- Frontend menampilkan pesan kebutuhan update backend jika API belum menyediakan versi checklist dan bobot Word yang sesuai. Penilaian standar tidak kembali ke pembagian rata saat backend tertinggal.

## Verifikasi

| Pemeriksaan | Hasil |
| --- | --- |
| Pencocokan dengan DOCX asli | PASS, 18 tabel dan 80 nama/urutan/bobot |
| Kesamaan kedua berkas data runtime | PASS, isi byte identik dan SHA sumber cocok |
| Build frontend `npm run build -- --webpack` | PASS, TypeScript dan 11 halaman statis |
| ESLint `npm run lint -- --quiet` | PASS |
| Seluruh tes Go dengan PostgreSQL | PASS, 25 tes pada package curriculum dan handler |
| `git diff --check` | PASS |

Tes Go memakai PostgreSQL lokal port 55439, masing-masing schema terisolasi. Cakupan tambahan mencakup bobot setiap level, mempertahankan ID teknik ekuivalen, mengabaikan bobot yang disuntikkan client, edit berbobot, otorisasi report, rekap, migrasi report lama, salinan keadaan awal, catatan progres, dan idempotensi. Loop integrasi menyimpan penilaian melalui endpoint API untuk setiap 18 alat/level dan memeriksa bobot hasilnya.

### Browser dengan fixture lokal

- PASS: seluruh 18 halaman level menampilkan jumlah, nama, urutan, dan bobot persis seperti Word.
- PASS: FX Level 1 Single Leg Balance + Forward Roll menghasilkan 3,00 / 10,00 dan 30%.
- PASS: submit report menyimpan nilai tersebut; edit menjadi hanya Forward Roll menghasilkan 2,00 / 10,00 dan 20% pada report serta rekap admin.
- PASS: PDF hasil unduhan memuat 1,00 / 1,00 dan 2,00 / 2,00 pada item yang dikuasai, total 3,00 / 10,00, dan 30%. Tidak terdapat pembagian 1,67. PDF dirender dan diperiksa secara visual.
- PASS: admin menampilkan enam item FX Level 1 dan satu rangkaian VT bernilai 10; textarea checklist bebas tidak muncul pada kategori standar.
- PASS: backend dengan versi lama memunculkan pesan update; setelah API sesuai dan muat ulang, penilaian tersedia kembali.
- PASS: halaman FX tidak overflow pada 320, 375, 768, 1440 px. Nama rangkaian VT panjang tidak overflow pada 320, 768, 1440 px.
- PASS: satu checklist VT yang dikuasai menghasilkan 10,00 / 10,00 dan 100%.

Fixture hanya dipakai untuk menguji tampilan dan variasi respons, bukan membuktikan koneksi database.

### Frontend → API Go → PostgreSQL nyata, seluruhnya lokal

API Go dijalankan menggunakan database sementara `gcl_word_e2e`, client frontend memakai konfigurasi lokalnya `http://localhost:8080/api`, dan browser menggunakan akun penilai sementara yang dibuat pada database tersebut. Respons data API tidak dimock; pemutar Drive dan gambar eksternal dibatasi karena bukan bagian dari uji penilaian.

- PASS: autentikasi dibaca oleh API dan role diverifikasi dari database.
- PASS: frontend menampilkan checklist FX dari database, dengan bobot 1, 2, 2, 2, 1, 2.
- PASS: browser mengirim report dengan dua teknik pertama dikuasai.
- PASS: query langsung PostgreSQL menunjukkan total_count 6, mastered_count 2, percentage 30, scoring_version `word-2026-12-v1`.
- PASS: reload halaman membaca kembali report 3,00 / 10,00 dari API; hasil bukan sekadar state React.

Tidak ada penulisan data produksi atau perubahan konfigurasi Vercel/VPS selama pemeriksaan.

## Antislop delivery gate untuk perubahan ini

- R-02 PASS: salinan nama teknik mengikuti Word sesuai permintaan; penjelasan baru ringkas dan berbahasa Indonesia.
- R-03 PASS: pengukuran FX dan rangkaian VT pada ukuran layar di atas tidak menemukan overflow.
- R-17/R-36/R-38 PASS: bobot dan jumlah butir berasal dari DOCX asli; screenshot report memakai data uji yang dinyatakan eksplisit.
- R-18/R-23 PASS: tidak menambahkan testimonial, atlet fiktif pada produksi, atau aset visual baru; placeholder aplikasi dipertahankan.
- R-24 PASS: tidak mengubah tujuan navigasi.
- R-25 PASS: mempertahankan warna panel dan label aplikasi yang ada; daftar referensi admin menggunakan permukaan serta warna teks konteks formulir yang sudah dipakai.
- R-26 PASS: dropdown status, submit, edit report, unduh PDF, pilihan kategori/level admin, dan retry dijalankan di browser.
- R-27 PASS: keadaan data tersedia, backend belum sesuai, serta muat ulang diperiksa.
- R-28 PASS: tidak mengubah FAQ.
- R-32 PASS: status tetap berupa select native dengan label teknik; daftar bobot admin adalah referensi baca, bukan kontrol semu.
- R-33 PASS: logika ditulis pada source Go/TSX; Python hanya mengekstrak dan membandingkan data Word serta menjalankan pemeriksaan.
- R-34 PASS: tidak menambah atau mengubah mekanisme tema; panel mengikuti referensi gelap pengguna dan konteks admin yang ada.
- R-35 PASS: build, tes PostgreSQL, pemeriksaan 18 level browser, uji integrasi nyata, dan inspeksi PDF selesai.
- R-37 PASS: arah visual mengikuti UI terkini serta screenshot pengguna, dengan ENERGY 2 / RHYTHM 2 / MOTION 1.
- R-01/R-04/R-06/R-07/R-08/R-09/R-10/R-12/R-13/R-14/R-19/R-22 PASS: tidak menambah dekorasi, ikon, font, animasi, kartu pemasaran, atau ilustrasi. Angka per teknik mengganti angka rata yang tidak tepat.
- Liveliness PASS: hierarki Data Atlet dan Skill Progress Summary tetap dipertahankan; accent status dan nilai tetap mengikuti antarmuka yang sudah ada.
- C-1/C-2/C-3 PASS: daftar dan bobot berasal dari kebutuhan penilaian; seluruh perhitungan memakai rubric yang sama.
- C-4/C-5 PASS: responsif diperiksa dan hasil tidak hanya didasarkan pada mock browser; koneksi API dan database lokal dibuktikan.
- R-05/R-11/R-15/R-16/R-20/R-21/R-29/R-30/R-31 PASS: mempertahankan komposisi, radius, CTA, palet, dan identitas aplikasi; alasan perubahan hanya akurasi penilaian dan keterbacaan bobot.

## Pratinjau uji

![FX Level 1 dengan bobot berbeda dan total 3 poin](screenshots/31_gcl_word_weighted_fx.png)

![Bobot pada layar kecil](screenshots/32_gcl_word_weighted_mobile.png)

![PDF dengan bobot per teknik](screenshots/33_gcl_word_weighted_pdf.png)

![Referensi satu rangkaian VT di admin](screenshots/34_gcl_word_vault_admin.png)

## Penerapan

### Tambahan 9 Desember 2026: tabel Difficulty

- Difficulty pada halaman video kini berupa tabel No., Teknik, dan Poin, dengan total pada footer. Tampilan mengikuti panel Execution yang sudah ada: permukaan gelap, garis pemisah, dan angka beraksen hijau GCL.
- Level standar memakai nama, urutan, dan bobot Word yang sama dengan checklist. Kategori tambahan memakai checklist dari API; materi tanpa checklist tetap menampilkan deskripsinya.
- PASS data: browser memeriksa seluruh 18 level, 80 nama teknik/bobot, dan total 10,00 per level menggunakan respons API uji lokal.
- PASS responsif: FX Level 1 serta rangkaian panjang Vault Level 3 tidak mengalami overflow halaman atau sel pada lebar 320, 375, 768, dan 1440 piksel. Pratinjau [ponsel](../output/playwright/difficulty-375.png) dan [desktop](../output/playwright/difficulty-1440.png) diperiksa secara visual.
- PASS aksesibilitas: tabel memakai judul yang terhubung, header kolom dan baris, serta footer total; kontras teks utama 15,10:1, nomor baris 7,26:1, dan angka hijau 15,80:1 terhadap panel. Tidak ada kontrol baru.
- PASS keadaan kosong: materi kategori tambahan tanpa checklist tetap menampilkan deskripsi, tanpa teknik buatan.
- PASS validasi: build produksi/TypeScript, ESLint halaman video, dan pemeriksaan whitespace Git selesai tanpa kesalahan.
- PASS antislop: komposisi serta ENERGY 2 / RHYTHM 2 / MOTION 1 tetap mengikuti UI yang ada; tabel memisahkan teknik dari bobot agar mudah dibandingkan, tanpa aset, dekorasi, atau animasi baru. Gate lainnya di atas tetap berlaku untuk lingkup perubahan ini.

Perubahan masih lokal pada saat verifikasi ini. Rilis backend dan frontend bersama. Backend harus dibuild ulang agar schema, data rubric, dan migrasi report lama aktif. Database tidak perlu dihapus atau dibuat ulang. Setelah kode tersedia di VPS, jalankan dari folder repo:

```bash
docker compose up -d --build backend
docker compose logs --tail=80 backend
```

Kemudian deploy frontend Vercel. Data video yang sudah diselaraskan mengirim `checklistVersion: word-2026-12-v1`. Kolom points harus terisi pada checklist standar dan item report hasil migrasi. Kolom previous_scoring menyediakan keadaan report sebelum migrasi jika perlu penelusuran.
