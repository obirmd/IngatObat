# PRD — IngatObat 🕐💊

> Aplikasi pengingat minum obat yang mudah dipakai lansia, dengan kabar kepada keluarga bila obat belum diminum.
> **Stack template:** Starter Next.js (Next.js, Node.js, PostgreSQL, Docker)
> **Ide awal:** Aplikasi pengingat jadwal minum obat untuk lansia, dengan notifikasi otomatis kepada anggota keluarga bila obat belum diminum.

---

## 1. Ringkasan

**IngatObat** adalah aplikasi web berbasis Next.js yang membantu lansia (60+) minum obat tepat waktu sesuai jadwal dokter.

- **Lansia** melihat jadwal hari ini, satu tombol besar "Sudah Minum", dan pengingat layar/suara.
- **Anggota keluarga** (caregiver) mengatur profil dan jadwal, dan mendapat notifikasi bila obat belum dikonfirmasi 30 menit setelah jadwal.
- **Caregiver pendamping di rumah** membantu menandai obat sudah/minum.
  **MVP difokuskan** pada jadwal obat harian, konfirmasi satu ketukan, riwayat kepatuhan, dan eskalasi ke keluarga — **tanpa** penjualan obat, konsultasi dokter, atau manajemen rawat inap.

---

## 2. Latar Belakang & Masalah

Banyak lansia minum lebih dari satu jenis obat dengan jadwal berbeda (pagi, siang, malam, sebelum/sesudah makan), sehingga sering terlupa, minimum dua kali, atau diminum di waktu salah — memperburuk hipertensi, diabetes, dan penyakit kronis. Keluarga yang tidak tinggal serumah tidak bisa memantau; baru tahu saat kondisi memburuk atau obat habis tanpa disadari.
Aplikasi pengingat umum terlalu rumit bagi lansia: huruf kecil, banyak menu, dan tidak ada mekanisme notifikasi otomatis ke keluarga saat jadwal terlewat.
---

## 3. Tujuan

| Target                                                                                       | Bobot  |
| -------------------------------------------------------------------------------------------- | ------ |
| Meningkatkan kepatuhan minum obat lansia ≥ 85% jadwal tepat waktu dalam 30 hari pertama      | Must   |
| Keluarga menerima notifikasi maksimal 2 menit setelah jadwal lewat 30 menit tanpa konfirmasi | Must   |
| Lansia mengonfirmasi minum obat ≤ 2 ketukan, tombol besar & huruf ≥ 20px                     | Must   |
| Mengurangi obat terlupa/diminum ganda lewat status Sudah Minum / Menunggu / Terlepas         | Must   |
| Keluarga mendapat ringkasan kepatuhan mingguan yang ringkas                                  | Should |
| **Bukan tujuan rilis MVP:**                                                                  |

- Bukan alat diagnosis / pengganti resep / rekomendasi dosis.
- Bukan toko, pembelian, atau pengiriman obat.
- Bukan telemedicine, konsultasi dokter, atau pemantauan tanda vital (tekanan darah, gula).
- Bukan aplikasi rawat inap/panti / manajemen obat rumah sakit.
- Tidak ada integrasi rekam medis elektronik rumah sakit pada MVP.

---

## 4. Pengguna Sasaran

| Peran                            | Deskripsi                                                                                     | Kebutuhan utama                                                                    |
| -------------------------------- | --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| **Lansia**                       | 1–5 obat rutin; ponsel dengan bantuan keluarga; butuh tampilan besar, suara, tombol sederhana | Cepat melihat jadwal, konfirmasi 1–2 ketukan, diganggu oleh pengingat yang jelas   |
| **Anggota keluarga / caregiver** | Tidak serumah, sibuk bekerja; mengatur jadwal, memantau kepatuhan, menerima notifikasi        | Pandang jadwal hari ini & riwayat, terhubung ke lansia, terima notifikasi terlewat |
| **Caregiver pendamping**         | Asisten/pengasuh di rumah                                                                     | Lihat obat sudah/belum diminum hari ini, bantu menandai                            |

---

## 5. User Stories

1. Sebagai lansia, saya ingin melihat jadwal obat hari ini dengan huruf besar dan nama obat jelas agar tahu obat apa yang harus diminum sekarang.
2. Sebagai lansia, saya ingin menekan satu tombol besar "Sudah Minum" saat pengingat berbunyi, tanpa mengisi formulir.
3. Sebagai anggota keluarga, saya ingin menambahkan obat, dosis, dan jadwal minum orang tua agar jadwal tersimpan dan pengingat berjalan otomatis.
4. Sebagai anggota keluarga, saya ingin menerima notifikasi bila obat belum diminum 30 menit setelah jadwal, agar bisa menelepon/mengingatkan.
5. Sebagai anggota keluarga, saya ingin melihat riwayat minum 7 hari terakhir untuk mengetahui pola keterlambatan.
6. Sebagai caregiver, saya ingin melihat obat mana yang sudah/belum diminum hari ini agar tidak memberi dua kali.

---

## 6. Fitur MVP

| ID  | Fitur                                                                                                                                                                                  | Status |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| F01 | Profil lansia & tautan keluarga: akun keluarga, profil lansia (nama, TTL, alergi, catatan dokter), undang anggota dengan kode undangan; maksimal 5 keluarga per lansia                 | Must   |
| F02 | Manajemen obat & jadwal berulang: nama, dosis, jumlah tablet, aturan sebelum/sesudah makan, jadwal berulang harian pada jam tertentu; edit/jeda/hentikan                               | Must   |
| F03 | Pengingat di layar lansia: layar penuh pada jam jadwal, nama obat, dosis, foto kemasan (jika ada), suara, kontras tinggi; berulang tiap 10 menit hingga konfirmasi atau batas tercapai | Must   |
| F04 | Konfirmasi "Sudah Minum" / "Lewati" 1 ketukan; Lewati meminta alasan singkat (lupa, mual, obat habis)                                                                                  | Must   |
| F05 | Eskalasi ke keluarga: tak ada konfirmasi 30 menit → notifikasi push & status **Terlepas** sedetik setelah batas tercapai, lengkap nama obat dan waktu jadwal.                          | Must   |
| F06 | Dashboard hari ini & riwayat kepatuhan: status Sudah Minum/Menunggu/Terlepas per jadwal; ringkasan 7 hari (persentase tepat waktu, jumlah terlepas, obat paling sering terlepas).      | Must   |
| F07 | Peringatan stok hampir habis (sisa 3 hari) — Should.                                                                                                                                   |
| F08 | Mode lansia: teks ≥ 20px, tombol ≥ 64px, kontras tinggi, opsi suara Indonesia membacakan nama & dosis — Should.                                                                        |

### Foto kemasan (Could)

- Keluarga mengunggah foto kotak/strip obat; lansia mencocokkan obat dengan foto di layar pengingat; batasi 2 MB, tipe JPG/PNG yang disimpan di /public/uploads (volume Docker).

---

## 7. Fitur Lanjutan (Pasca-MVP)

- Eskalasi & pengingat via WhatsApp/SMS untuk lansia tanpa smartphone.
- Pindai resep (OCR): foto resep → daftar obat/dosis/jadwal, nanti dikoreksi keluarga.
- Laporan kepatuhan PDF 30 hari untuk dibawa ke dokter/apotek.
- Pengingat isi ulang apotek: integrasi apotek terdekat berdasarkan riwayat stok.
- Jam tangan pintar / wearable: konfirmasi minum dari smartwatch.
- Mode lansia tambahan: akses lisan/keyset, desain a11y lebih tinggi.

---

## 8. Alur Pengguna Utama

1. Keluarga mendaftar → membuat profil lansia → tambah obat/dosis/jadwal → jadwal aktif muncul di layar lansia.
2. Lansia dapat notifikasi layar penuh → baca nama & dosis → tombol "Sudah Minum" → status berubah & keluarga melihat.
3. Lansia tidak tekan apa-apa 30 menit → sistem tandai Terlepas → keluarga terima push → telepon lansia → keluarga tandai minum/lewat.
4. Keluarga buka dashboard → lihat hari ini + ringkasan 7 hari → detail obat sering terlepas → ubah jam/dosis sesuai arahan dokter.

---

## 9. Kebutuhan Teknis

Stack: Next.js (App Router, RSC + Route Handlers), Node.js, PostgreSQL, Docker.

- **Autentikasi:** sesi berbasis Node.js, role family | elderly | caregiver.
- **Database:** PostgreSQL satu-satunya RDBMS; Prisma ORM + migrasi terjalan di container startup.
- **Docker Compose:** service app (Next.js/Node), service db (PostgreSQL 16), volume persisten, .env, healthcheck DB sebelum app menerima trafik.
- **Worker pengingat:** Node.js terpisah di dalam container, berjalan tiap 1 menit (node-cron) memeriksa jadwal jatuh tempo, membuat pengingat, memicu eskalasi 30 menit setelah jadwal tanpa log konfirmasi.
- **Notifikasi:** Web Push API + in-app real-time; simpan subscription push di PostgreSQL; kirim ulang tiap 10 menit sampai ada konfirmasi.
- **Foto kemasan:** /public/uploads, volume Docker, batas 2 MB, tipe JPG/PNG; migrasi ke object storage setelah MVP.
- **Mode lansia:** CSS variabel ukuran font & tombol di Next.js, tanpa halaman terpisah — satu codebase melayani kedua tampilan.
- **Validasi server jadwal:** tidak boleh dua jadwal aktif untuk obat yang sama pada jam sama; dosis wajib; setiap perubahan jadwal keluarga dicatat di tabel riwayat perubahan.

---

## 10. Model Data

| Entitas            | Field utama                                                                                                                                                                                           |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| User               | id UUID, name VARCHAR(100), email VARCHAR(255), phone VARCHAR(20), password_hash VARCHAR(255), role ENUM('family','elderly','caregiver'), created_at TIMESTAMP                                        |
| ElderlyProfile     | id UUID, user_id UUID, name VARCHAR(100), birth_date DATE, allergies TEXT, doctor_note TEXT, emergency_phone VARCHAR(20), created_by UUID                                                             |
| FamilyLink         | id UUID, elderly_id UUID, user_id UUID, relation VARCHAR(50), invite_code VARCHAR(20), status ENUM('pending','active'), created_at TIMESTAMP                                                          |
| Medication         | id UUID, elderly_id UUID, name VARCHAR(100), dose VARCHAR(50), unit VARCHAR(20), stock_tablets INTEGER, photo_url VARCHAR(255), instruction ENUM('before_meal','after_meal','any'), is_active BOOLEAN |
| MedicationSchedule | id UUID, medication_id UUID, time_of_day TIME, days_of_week INTEGER[], start_date DATE, end_date DATE, is_active BOOLEAN                                                                              |
| MedicationLog      | id UUID, schedule_id UUID, elderly_id UUID, scheduled_at TIMESTAMP, status ENUM('taken','missed','skipped'), taken_at TIMESTAMP, skip_reason VARCHAR(100), marked_by UUID                             |
| Notification       | id UUID, elderly_id UUID, recipient_id UUID, medication_id UUID, type ENUM('reminder','missed_escalation','low_stock'), message TEXT, is_read BOOLEAN, sent_at TIMESTAMP                              |
| PushSubscription   | id UUID, user_id UUID, endpoint TEXT, p256dh TEXT, auth TEXT, created_at TIMESTAMP                                                                                                                    |
| **Aturan data:**   |

- Satu lansia memiliki 1 ElderlyProfile; banyak User dapat terikat via FamilyLink.
- MedicationSchedule mengacu ke 1 Medication milik lansia yang sama.
- MedicationLog mencatat setiap konfirmasi; marked_by boleh elderly atau caregiver.
- Notification dikirim dari worker yang mencocokkan MedicationSchedule ke PushSubscription/Notification.

---

## 11. Endpoint API

| Method                                                                                                                                     | Path                     | Deskripsi                                                      |
| ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------ | -------------------------------------------------------------- |
| POST                                                                                                                                       | /api/auth/register       | Daftarkan akun family/caregiver (nama, email, HP, password).   |
| POST                                                                                                                                       | /api/auth/login          | Login; buat sesi role family/elderly/caregiver.                |
| POST                                                                                                                                       | /api/elderly             | Buat profil lansia + alergi + nomor darurat.                   |
| GET                                                                                                                                        | /api/elderly             | Daftar lansia yang terhubung ke pengguna login.                |
| POST                                                                                                                                       | /api/medications         | Tambah obat untuk lansia + dosis + stok awal.                  |
| GET                                                                                                                                        | /api/medications         | Daftar obat aktif lansia + sisa stok.                          |
| POST                                                                                                                                       | /api/schedules           | Buat jadwal berulang (jam + hari).                             |
| GET                                                                                                                                        | /api/schedules/today     | Jadwal hari ini + status Sudah Minum/Menunggu/Terlepas.        |
| POST                                                                                                                                       | /api/medication-logs     | Catat telah minum atau dilewati.                               |
| GET                                                                                                                                        | /api/dashboard/adherence | Ringkasan kepatuhan 7 & 30 hari + obat paling sering terlepas. |
| GET                                                                                                                                        | /api/notifications       | Daftar notifikasi pengingat & eskalasi untuk pengguna login.   |
| PATCH                                                                                                                                      | /api/medications/:id     | Ubah dosis, jadwal aktif, atau stok (rekap resep).             |
| **Validasi server:** dosis wajib; tidak dua jadwal aktif harian yang bertabakan; MedicationSchedule hanya aktif bila Medication.is_active. |

---

## 12. Tahapan Pengembangan

| Fase                             | Waktu      | Fokus                                                                                                           |
| -------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------- |
| Fase 1 — Fondasi                 | Minggu 1–2 | Setup Next.js + PostgreSQL + Docker Compose; autentikasi, profil lansia, FamilyLink, migrasi awal.              |
| Fase 2 — Jadwal & Pengingat      | Minggu 3–4 | CRUD obat & jadwal berulang; worker pengingat tiap menit; layar pengingat mode lansia; konfirmasi Sudah/Lewati. |
| Fase 3 — Eskalasi & Dashboard    | Minggu 5–6 | Notifikasi eskalasi 30 menit ke keluarga; dashboard hari ini; riwayat 7 hari; peringatan stok hampir habis.     |
| Fase 4 — Uji Lansia & Peluncuran | Minggu 7–8 | Uji 5 keluarga & lansia; perbaiki ukuran huruf & alur 1 ketukan; Docker di staging; peluncuran MVP.             |

---

## 13. Metrik Keberhasilan

| Metrik                                                                             | Target     |
| ---------------------------------------------------------------------------------- | ---------- |
| Jadwal obat berstatus Sudah Minum tepat waktu (30 hari pertama)                    | ≥ 85%      |
| Notifikasi eskalasi terlepas terkirim ke keluarga ≤ 2 menit setelah batas 30 menit | ≥ 90%      |
| Lansia mengonfirmasi tanpa bantuan keluarga minggu 2                               | ≥ 80%      |
| Waktu konfirmasi rata-rata dari pengingat pertama                                  | ≤ 10 menit |
| Keluarga membuka dashboard kepatuhan ≥ 3 kali/minggu                               | ≥ 70%      |
| Nol kejadian obat yang sama diminum dua kali dalam 1 jadwal                        | 0 kasus    |

---

## 14. Risiko & Mitigasi

| Risiko                                                             | Mitigasi                                                                                         |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| Lansia kesulitan: huruf kecil, menu rumit, takut salah tekan       | Mode lansia: huruf ≥ 20px, tombol ≥ 64px, 1 layar 1 tugas; uji 5 lansia sebelum rilis.           |
| Pengingat tidak sampai (ponsel mati/tidak internet/notif diblokir) | Status Menunggu/Terlepas di dashboard keluarga; kirim ulang tiap 10 menit; eskalasi ke keluarga. |
| Salah input nama/dosis/jadwal → lansia minum obat salah            | Wajib konfirmasi ulang; tampilkan foto kemasan; catat siapa mengubah & kapan.                    |
| Keluarga terganggu notifikasi eskalasi berlebihan                  | Batasi 1 notifikasi per jadwal terlepas; gabungkan jika ada beberapa obat; ringkasan harian.     |
| Data kesehatan bocor / akses anggota keluarga tanpa hak            | Autentikasi sesi; FamilyLink kode undangan; hemat akses hanya anggota aktif.                     |

---

## 15. Pertanyaan Terbuka

1. Apakah batas toleransi eskalasi 30 menit tetap untuk semua obat, atau berbeda untuk obat kritis (insulin, jantung)?
2. Apakah keluarga boleh menandai minum atas nama lansia, atau hanya lansia yang mengonfirmasi?
3. Apakah pengingat suara + Web Push cukup, atau MVP wajib mendukung WhatsApp/SMS untuk lansia tanpa smartphone?
4. Apakah 1 akun keluarga boleh mengelola lebih dari 1 lansia (misal kedua orang tua) dalam 1 dashboard?
5. Foto resep/kemasan: diunggah/ditempel; bagaimana persetujuan lansia atas data kesehatan diatur?

---

_Disusun dari spesifikasi PRD IngatObat. Dipersiapkan untuk pengembangan MVP (Fase 1–4)._
