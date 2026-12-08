# GCL API

Backend untuk Gymnastics Competition Level (GCL), memakai Go dan PostgreSQL.

Untuk VPS dan frontend Vercel, ikuti [panduan HTTPS API](../docs/deploy-https.md). Build Docker menyertakan database zona waktu lewat `-tags timetzdata` agar `Asia/Jakarta` tersedia pada image runtime Alpine.

## Konfigurasi

Set environment berikut sebelum menjalankan `go run ./cmd/api`:

| Variabel | Keterangan |
| --- | --- |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Koneksi PostgreSQL. Default lokal: `localhost:5432`, user `mymac`, database `gls_fik_db`. |
| `JWT_SECRET` | Secret acak yang kuat untuk sesi. Wajib diisi; login gagal jika kosong. |
| `GOOGLE_CLIENT_ID` | OAuth client ID yang sama dengan `NEXT_PUBLIC_GOOGLE_CLIENT_ID` di frontend. Wajib untuk login Google. |
| `ADMIN_EMAILS` | Daftar email admin awal dipisahkan koma. Berlaku saat akun Google pertama kali dibuat. Login berikutnya mempertahankan role yang ditentukan admin. |
| `FRONTEND_URL` | Origin frontend tambahan untuk CORS, dipisahkan koma. |
| `PUBLIC_API_URL` | Origin backend publik `https://api.gymnasticcomplevel.com`, untuk URL thumbnail di balik proxy. Docker Compose memakai origin ini secara bawaan. Jika variabel kosong saat menjalankan Go langsung, memakai origin request. |
| `PORT` | Port HTTP; default `8080`. |

Startup menjalankan migrasi, menormalkan email menjadi huruf kecil, menambahkan materi awal yang belum ada, dan menyalin checklist kurikulum ke tiap video satu kali. Perubahan materi/checklist dari admin dipertahankan. Akun demo beserta password bawaan tidak dibuat lagi. Admin awal masuk lewat Google dengan email pada `ADMIN_EMAILS`; akun lain otomatis menjadi `user` dan tampil pada manajemen user.

Password bawaan akun demo lama ditolak khusus pada ID akun seed tersebut. Akun tetap tersimpan, dapat masuk melalui Google terverifikasi, dan dapat memakai password baru yang secara eksplisit ditetapkan admin.

## Materi dan progres

- `GET /api/videos` dan `GET /api/videos/:id` menampilkan metadata. Sumber Drive video terkunci hanya tersedia pada metadata untuk admin.
- `GET /api/videos/:id/playback` tersedia untuk video gratis; video lain memerlukan sesi yang valid.
- `GET /api/videos/:id/thumbnail` mengambil gambar cuplikan dari Drive di server. URL thumbnail tidak membocorkan ID Drive. Sampul episode selalu mengikuti video Google Drive; input thumbnail manual tidak digunakan. Jika Drive belum menyediakan cuplikan, UI menampilkan penanda sampul kosong.
- Kategori baru mendapat ID otomatis dan urutan setelah kategori terakhir di server. Saat startup, kategori lama dengan ID kosong diperbaiki beserta relasi video/tekniknya.
- Sampul kategori bersifat opsional. Formulir menerima gambar yang dapat dibaca browser, memperkecil ke lebar/tinggi maksimal 1280 px, dan mengubahnya menjadi WebP maksimal 512 KB. `POST /api/categories` dan `PUT /api/categories/:id` menerima `coverData` berupa data URL gambar. Tidak mengirim field ini mempertahankan sampul; string kosong menghapusnya. Gambar disimpan pada PostgreSQL dan dilayani melalui `GET /api/categories/:id/cover`, sehingga tidak memerlukan folder upload atau volume Docker baru.
- Kurikulum bawaan hanya diisi pada database baru; penanda `seed_states` mencegah episode/kategori yang telah dihapus muncul kembali saat restart. Instalasi yang sudah berisi kategori dianggap sudah memiliki kurikulum dan tetap menggunakan materi saat ini.
- `GET /api/videos/:id/tracker` mengambil checklist, status, catatan pribadi, dan persentase pemahaman akun yang masuk.
- `PUT /api/videos/:id/tracker/items/:itemId` menerima `{ "status": "pending|review|understood", "note": "..." }`.
- `PUT /api/videos/:id/tracker/note` menerima `{ "note": "..." }`.

Checklist kategori khusus dapat dikelola bersama video melalui field `checklistItems: [{ "id": "...", "name": "...", "points": 2 }]`. Pertahankan ID ketika mengubah nama/urutan agar progres tetap terkait item yang sama. ID kosong membuat item baru; array kosong menghapus checklist. Maksimal 100 item per video, 500 karakter per nama, dan 2000 karakter per catatan. Bobot yang tidak ditentukan mendapat bagian rata dari 10 poin; persentase menggunakan jumlah bobot yang dikuasai dibanding total bobot.

### Bobot Word dan report atlet

Untuk `cat-fx`, `cat-ph`, `cat-sr`, `cat-vt`, `cat-pb`, dan `cat-hb` pada Level 1–3, backend menggunakan rubric versi `word-2026-12-v1` dari `internal/curriculum/checklist.json`. Isinya diekstrak dari Word: 80 butir pada 18 alat/level, total setiap level 10 poin. Field `points` disimpan pada checklist video dan item report. Bobot input client tidak menentukan nilai report; backend menyalin bobot definisi dan menghitung jumlah poin teknik berstatus `understood`. Persentase = poin diperoleh / total bobot × 100. Jumlah keterampilan yang dikuasai tetap ditampilkan sebagai informasi terpisah.

Pada alat/level standar, create/update video menyelaraskan checklist dengan Word. Kategori khusus yang belum mempunyai rubric Word tetap menggunakan checklist admin; bobot yang belum ditentukan memakai pembagian total 10 secara merata. Ketentuan pengelolaan checklist bebas pada paragraf sebelumnya berlaku untuk kategori khusus ini.

Saat startup, checklist standar dan report lama yang belum memakai versi ini diselaraskan secara transaksional. Nama/ID teknik yang cocok, termasuk variasi istilah lama seperti `2 sec` dan `2 detik`, mempertahankan status serta catatannya. PH menjadi satu item circle; VT menjadi satu rangkaian utuh. Untuk report VT lama yang berisi beberapa fase, rangkaian dikuasai hanya jika seluruh item fase lama dikuasai. Catatan fase digabungkan; jika melebihi 2000 karakter, tampilan catatan dipangkas tetapi data aslinya tetap terdapat dalam salinan report.

Report menyimpan JSON keadaan semula pada kolom `athlete_reports.previous_scoring` (tidak dikirim dalam API). `scoring_version` mencegah penghitungan ulang berulang. Report yang videonya sudah tidak ada atau alat/levelnya tidak dapat dikenali tetap dipertahankan tanpa tebakan bobot. Perubahan rubric berikutnya harus memakai nomor versi baru.

- `GET /api/videos/:id/reports`: report pemilik akun; admin dapat melihat semua report pada video tersebut.
- `POST /api/videos/:id/reports`: simpan identitas atlet, status, dan catatan; backend menghitung bobot.
- `PUT /api/reports/:id` dan `DELETE /api/reports/:id`: pemilik report atau admin.
- `GET /api/admin/reports`: rekap admin, termasuk `earnedPoints`, `totalPoints`, `percentage`, dan `scoringVersion`.

Frontend menyertakan salinan data rubric yang identik untuk referensi formulir admin. Penilaian standar menolak backend yang belum mengirim `checklistVersion` serta daftar bobot yang sesuai, agar deploy frontend lebih awal tidak menghasilkan perhitungan rata yang keliru. Rilis backend dan frontend bersama; tidak membutuhkan variabel environment tambahan. Detail verifikasi ada pada `docs/gcl-word-assessment-validation.md`.

JWT membuktikan sesi; role dan keberadaan akun diperiksa ulang dari database setiap request. Promosi/demosi berlaku juga pada token yang sudah diterbitkan. Progres pribadi terikat pada akun, video, dan ID checklist; endpoint tracker lama juga membatasi akses ke pemilik akun.

## Verifikasi

`go test ./...` menjalankan tes yang tidak membutuhkan database. Untuk tes integrasi lengkap, sediakan database PostgreSQL khusus pengujian:

```sh
TEST_DATABASE_URL='postgres://USER@127.0.0.1:PORT/TEST_DB?sslmode=disable' go test ./...
```

Tes membuat dan membersihkan schema tersendiri. Verifikasi Google dimock; pengujian tidak mengakses akun Google sungguhan. Cakupan meliputi login bersamaan, registrasi admin, promosi/demosi, pemisahan progres antar akun/video, validasi checklist, sumber video terkunci, proxy thumbnail, serta persistensi metadata saat startup ulang.
