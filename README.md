# Gymnastics Competition Level (GCL)

Platform materi video senam artistik dengan akses gratis untuk video pilihan, login Google, tracker belajar pribadi, dan pengelolaan konten serta akun oleh admin.

## Menjalankan aplikasi

Frontend memakai Next.js 16 di `frontend/`; API Go dan PostgreSQL berada di `backend/`. Baca [konfigurasi backend](backend/README.md) untuk variabel database, autentikasi, dan perintah pengujian.

Konfigurasi frontend di `frontend/.env.local`:

```dotenv
NEXT_PUBLIC_API_URL=https://api.gymnasticcomplevel.com/api
NEXT_PUBLIC_GOOGLE_CLIENT_ID=your-google-oauth-client-id.apps.googleusercontent.com
```

`GOOGLE_CLIENT_ID` pada backend harus sama dengan client ID frontend. Daftarkan origin frontend yang digunakan pada pengaturan OAuth Google. `JWT_SECRET` wajib diatur, termasuk ketika menjalankan Docker Compose.

Alamat API bawaan adalah `https://api.gymnasticcomplevel.com/api`. Untuk memakai backend lokal saat pengembangan, override `NEXT_PUBLIC_API_URL=http://localhost:8088/api` di `frontend/.env.local`. Pada Vercel, gunakan alamat HTTPS produksi dan redeploy setelah mengubah environment. Ikuti [panduan HTTPS dan Vercel](docs/deploy-https.md) untuk konfigurasi VPS.

```sh
npm --prefix frontend install
npm run dev
```

Jalankan API terpisah mengikuti petunjuk backend atau gunakan `docker compose up --build` setelah konfigurasi environment tersedia. Login dan perubahan admin memerlukan API serta database aktif; aplikasi tidak membuat sesi atau menyimpan perubahan admin secara lokal ketika server gagal.

## Alur akun dan belajar

- Login Google yang terverifikasi menyimpan akun baru sebagai `user`. Email bootstrap pada `ADMIN_EMAILS` hanya menentukan admin ketika akun tersebut pertama kali dibuat.
- Setelah login melalui halaman masuk atau popup, user diarahkan ke `/#katalog-video` dan admin ke `/admin`.
- Admin melihat akun pada **Users & Roles** dan dapat mengangkat user menjadi admin. API memeriksa role terbaru dari database untuk setiap permintaan; tampilan akun diperbarui saat kembali ke tab dan berkala.
- Tamu dapat menonton materi gratis. Endpoint pemutaran memerlukan sesi valid untuk materi lainnya.
- Formulir penilaian atlet memakai status **Belum dikuasai** dan **Sudah dikuasai**, dengan nama atlet, klub, dan daerah. Report dapat disimpan, diedit, dihapus, dan diunduh sebagai PDF; admin mempunyai rekap seluruh report.
- Checklist enam alat pada Level 1–3 mengikuti Lembar Penilaian Progress Senam Artistik: 18 kelompok, 80 butir, masing-masing level berbobot total 10 poin. Nilai diperoleh dari penjumlahan bobot teknik yang dikuasai. PH dan VT memakai satu checklist utuh per level bernilai 10 poin.
- Catatan per teknik mempunyai aksi tambah, simpan, ubah, batal, serta hapus dengan konfirmasi. Isian penilaian dan catatan dikirim ke server ketika report disubmit atau perubahan report disimpan.
- Ringkasan penguasaan dan PDF dihitung dari bobot checklist yang diisi penilai, bukan analisis gerakan otomatis dari video. Report lama pada alat/level yang dikenali dihitung ulang saat backend mulai, dengan salinan data sebelumnya tetap disimpan di database.
- Bagian **Lanjutkan belajar** di bawah tracker menampilkan hingga tiga video lain dari katalog dan tautan ke katalog lengkap.

## Menambahkan video

Admin dapat mengatur judul, difficulty, execution, sumber Google Drive, durasi, dan status akses. Checklist alat standar Level 1–3 beserta bobotnya mengikuti Word secara otomatis dan ditampilkan sebagai daftar referensi di formulir admin. Kategori khusus tetap dapat mengatur checklist sendiri. Thumbnail otomatis mengikuti sumber video; jika sumber tidak menyediakan gambar yang dapat diakses, aplikasi menampilkan placeholder.

Perubahan metadata atau checklist yang disimpan admin dipertahankan setelah API dimulai ulang. Menambah video pada level yang sama tidak menggabungkan progresnya dengan video lain.

## Foto dokumentasi

Foto pada kartu alat, pengenalan platform, dan visual halaman masuk menggunakan dokumentasi senam putra asli dalam format WebP. Sumber, fotografer, dan lisensi tercatat pada [daftar sumber foto](docs/photo-sources.md) dan halaman publik `/photo-credits`. Versi WebP mengikuti lisensi masing-masing foto sumber.

## Pemeriksaan

```sh
npm run lint
npm run build
```

Tes integrasi backend menggunakan database PostgreSQL khusus pengujian melalui `TEST_DATABASE_URL`; petunjuk lengkap ada pada README backend.
