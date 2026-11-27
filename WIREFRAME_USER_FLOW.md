# IngatObat — Wireframe & User Flow

**Project:** IngatObat  
**Scope:** Keluarga (penyusun jadwal) & Lansia (penerima pengingat)  
**Status:** Wireframe & user flow specification  
**Stack target:** Tailwind CSS (config-based design tokens, see Section 3)

---

## 1. User Flow (Mermaid Flowchart)

### Alur Keluarga

```mermaid
flowchart TD
    subgraph Keluarga ["Alur Keluarga"]
        A[Mulai] --> B[Landing / Register]
        B -->|email + password| C[Verifikasi Akun]
        C --> D[Onboarding: Tambah Profil Lansia]
        D -->|nama, tanggal lahir, kontak darurat, alergi| E[Profil Lansia Tersimpan]
        E --> F[Undang Anggota Keluarga (kode undangan)]
        F --> G[Tambah Obat]
        G -->|nama, dosis, jumlah, waktu, sebelum/sesudah makan| H[Atur Jadwal: harian, ulang jam tertentu]
        H --> I[Dashboard: Hari Ini]
        I --> J{Obat tersisa ≤ 3 hari?}
        J -->|Ya| K[Tampilkan Low Stock Alert]
        J -->|Tidak| L[Selesai Alur Keluarga]
    end

    subgraph Lansia ["Alur Lansia (pengguna akhir)"]
        M[Terima Pengingat Penuh Layar]
        M --> N[Tampilkan nama obat, dosis, gambar pil, opsi bunyi]
        N --> O[Tekan "Sudah Minum"]
        N --> P[Tekan "Lewati"]
        O --> Q[Catat timestamp, status = Sudah Minum]
        P --> R[Tanya alasan: lupa, mual, obat habis]
        R --> S[Catat timestamp, status = Lewati + alasan]
        Q --> T[Update Dashboard: badge status]
        S --> T
    end

    I --> U{Konfirmasi dalam 30 menit?}
    U -->|Tidak| V[Push Notifikasi ke Keluarga: "Terlewat" + nama obat + waktu jadwal]
    U -->|Ya| W[Selesai]
    V --> W
    T --> U
```

### Ringkasan Titik Keputusan

| Titik                | Kondisi                          | Aksi                                          |
| -------------------- | -------------------------------- | --------------------------------------------- |
| Register             | Email sudah terdaftar            | Tampilkan error "Email sudah digunakan"       |
| Register             | Password terlalu lemah           | Tampilkan error "Password terlalu lemah"      |
| Jadwal               | Waktu pengingat tiba             | Tampilkan layar pengingat penuh ke lansia     |
| Konfirmasi           | Tidak ada respons dalam 30 menit | Push notifikasi "Terlewat" ke keluarga        |
| Stok                 | Sisa tablet ≤ 3 hari             | Tampilkan banner Low Stock Alert di dashboard |
| Sudah Minum hari ini | Tombol diklik lagi               | Tombol nonaktif (sudah dikonfirmasi hari ini) |

---

## 2. Wireframe Setiap Layar

Setiap layar dilengkapi dengan **empty state** dan **error state** di bawah wireframe utama.

### a. Landing / Register

Field: email, password, konfirmasi password.

```
┌─────────────────────────────────────┐
│  IngatObat                          │
│  Jaga kesehatan orang tua di rumah  │
│                                     │
│         Daftar Akun                 │
│                                     │
│  Email        [________________]    │
│  Password     [________________]    │
│  Konfirmasi   [________________]    │
│                                     │
│         [ Daftar ]                  │
│                                     │
│  Sudah punya akun? [Masuk]          │
└─────────────────────────────────────┘
```

**Empty state:** Tidak berlaku (layar entri awal). Jika sudah login, dialihkan ke Dashboard Hari Ini.

**Error state:**

```
┌─────────────────────────────────────┐
│  IngatObat                          │
│                                     │
│  Email        [________________]    │
│               ⚠ Email sudah digunakan│
│  Password     [________________]    │
│               ⚠ Password terlalu lemah│
│  Konfirmasi   [________________]    │
│                                     │
│         [ Daftar ] (disabled)       │
└─────────────────────────────────────┘
```

### b. Onboarding: Tambah Profil Lansia

Field: nama, tanggal lahir, nomor telepon darurat, alergi (opsional).

```
┌─────────────────────────────────────┐
│  Tambah Profil Lansia               │
│                                     │
│  Nama Lengkap   [________________]  │
│  Tanggal Lahir  [________________]  │
│  Kontak Darurat [________________]  │
│  Alergi         [________________]  │
│               (opsional)            │
│                                     │
│         [ Simpan Profil ]           │
│                                     │
└─────────────────────────────────────┘
```

**Empty state — belum ada profil:**

```
┌─────────────────────────────────────┐
│  Profil Lansia                      │
│                                     │
│  Belum ada profil lansia            │
│                                     │
│         [ Tambah Profil Pertama ]   │
└─────────────────────────────────────┘
```

### c. Tambah Obat

Field: nama obat, dosis (mg), jumlah (tablet), waktu dropdown (Pagi/Siang/Malam), sebelum/sesudah makan.

```
┌─────────────────────────────────────┐
│  Tambah Obat                        │
│                                     │
│  Nama Obat      [________________]  │
│  Dosis (mg)     [________________]  │
│  Jumlah Tablet  [________________]  │
│  Waktu          [Pagi/Siang/Malam ▼]│
│  Makan          [Sebelum/Sesudah ▼] │
│                                     │
│         [ Simpan Obat ]             │
└─────────────────────────────────────┘
```

**Empty state:** Tidak ada obat yang ditambahkan — dialihkan ke Dashboard Hari Ini empty state (lihat 2f).

**Error state:**

```
┌─────────────────────────────────────┐
│  Tambah Obat                        │
│                                     │
│  Nama Obat      [________________]  │
│               ⚠ Wajib diisi         │
│  Dosis (mg)     [abc________]       │
│               ⚠ Dosis harus angka   │
│  Jumlah Tablet  [________________]  │
│  Waktu          [Pagi/Siang/Malam ▼]│
│  Makan          [Sebelum/Sesudah ▼] │
│                                     │
│         [ Simpan Obat ] (disabled)  │
└─────────────────────────────────────┘
```

### d. Layar Pengingat (Tampilan Lansia)

Teks besar, nama obat di atas, dosis di bawah, placehold gambar pil, dua tombol besar: "Sudah Minum" (hijau) dan "Lewati" (merah), tautan "Snooze 10 menit".

Mode Lansia: text-4xl, tombol h-20, kontras tinggi.

```
┌─────────────────────────────────────┐
│  08:00 WIB                          │
│                                     │
│  Obat Tekanan Darah                 │
│  1 tablet                           │
│                                     │
│  ┌─────────────────────────┐        │
│  │     [Gambar Pil]        │        │
│  └─────────────────────────┘        │
│                                     │
│  [ Sudah Minum ]   [ Lewati ]       │
│                                     │
│         Snooze 10 menit             │
└─────────────────────────────────────┘
```

**Empty state — tidak ada pengingat aktif:**

```
┌─────────────────────────────────────┐
│  Pengingat                          │
│                                     │
│  Jadwal belum mulai                 │
│                                     │
│         [ Kembali ke Dashboard ]    │
└─────────────────────────────────────┘
```

**Error state — sudah dikonfirmasi hari ini:**

```
┌─────────────────────────────────────┐
│  Obat Tekanan Darah                 │
│  1 tablet                           │
│                                     │
│  [ Sudah Minum ][disabled] [Lewati] │
│                                     │
│  Sudah dikonfirmasi hari ini        │
└─────────────────────────────────────┘
```

### e. Konfirmasi: Sudah Minum / Lewati

Setelah tap, toast: "Tercatat jam ..." Lewati meminta pilihan alasan: lupa, mual, obat habis.

```
┌─────────────────────────────────────┐
│  Tercatat jam 08:05                 │
│                                     │
│  Obat Tekanan Darah — Lewati        │
│                                     │
│  Alasan:                            │
│  ( ) Lupa                           │
│  ( ) Mual                           │
│  ( ) Obat Habis                     │
│                                     │
│         [ Simpan ]                  │
└─────────────────────────────────────┘
```

**Toast (overlay):**

```
┌─────────────────────────────────────┐
│  ✓ Tercatat jam 08:05               │
└─────────────────────────────────────┘
```

**Empty state:** Tidak berlaku (layar konfirmasi selalu muncul setelah aksi).

### f. Dashboard — Hari Ini

Daftar kartu obat: nama, dosis, badge status (Sudah Minum / Menunggu / Terlewat), waktu terakhir diminum.

```
┌─────────────────────────────────────┐
│  Obat Hari Ini                      │
│                                     │
│  ┌─────────────────────────────┐   │
│  │ Obat Tekanan Darah          │   │
│  │ 1 tablet · Pagi · Sebelum   │   │
│  │ [Sudah Minum] 08:05         │   │
│  └─────────────────────────────┘   │
│                                     │
│  ┌─────────────────────────────┐   │
│  │ Obat Kolesterol             │   │
│  │ 1 tablet · Siang · Sesudah  │   │
│  │ [Menunggu] —                │   │
│  └─────────────────────────────┘   │
│                                     │
│  ┌─────────────────────────────┐   │
│  │ Obat Asam Urat              │   │
│  │ 1 tablet · Malam · Sebelum  │   │
│  │ [Terlewat] —                │   │
│  └─────────────────────────────┘   │
│                                     │
│  [⚠ Sisa obat tinggal 3 hari]       │
│  [ Isi Ulang ]                      │
└─────────────────────────────────────┘
```

**Empty state — belum ada obat:**

```
┌─────────────────────────────────────┐
│  Obat Hari Ini                      │
│                                     │
│  Belum ada obat ditambahkan         │
│                                     │
│         [ Tambah Obat ]             │
└─────────────────────────────────────┘
```

**Error state:** Gagal memuat jadwal — coba lagi.

```
┌─────────────────────────────────────┐
│  Obat Hari Ini                      │
│                                     │
│  Gagal memuat jadwal                │
│                                     │
│         [ Coba Lagi ]               │
└─────────────────────────────────────┘
```

### g. Dashboard — Riwayat 7 Hari

Statistik: persentase tepat waktu, total terlewat, obat paling sering terlewat; daftar per hari per obat status.

```
┌─────────────────────────────────────┐
│  Riwayat 7 Hari                     │
│                                     │
│  Tepat waktu   85%                  │
│  Total terlewat  2                  │
│  Paling sering   Obat Tekanan Darah │
│  terlewat                              │
│                                     │
│  Senin    Obat Tekanan Darah  Sudah Minum│
│  Senin    Obat Kolesterol     Menunggu   │
│  Selasa   Obat Tekanan Darah  Terlewat   │
│  ...                                │
└─────────────────────────────────────┘
```

**Error state — belum ada data:**

```
┌─────────────────────────────────────┐
│  Riwayat 7 Hari                     │
│                                     │
│  Belum ada data riwayat             │
│                                     │
│         [ Kembali ke Hari Ini ]     │
└─────────────────────────────────────┘
```

### h. Low Stock Alert

Banner: "Sisa obat tinggal 3 hari", CTA "Isi Ulang".

```
┌─────────────────────────────────────┐
│                                     │
│  ⚠ Sisa obat tinggal 3 hari         │
│  Obat Tekanan Darah                 │
│                                     │
│         [ Isi Ulang ]               │
│                                     │
└─────────────────────────────────────┘
```

**Empty state:** Tidak ada obat dengan stok rendah — banner tidak ditampilkan.

**Error state:** Gagal memuat data stok — sembunyikan paksa, coba lagi di layar pengaturan.

---

## 3. Spesifikasi Desain Visual (Berdasarkan Tailwind Config)

### Palet Warna

| Token          | Nilai                                         | Digunakan untuk                               |
| -------------- | --------------------------------------------- | --------------------------------------------- |
| primary        | `#3B82F6` (blue-500)                          | Tombol utama, tautan aktif, badge primary     |
| success        | `#10B981` (emerald-500)                       | Tombol "Sudah Minum", status terpenuhi        |
| warning        | `#F59E0B` (amber-500)                         | Banner low stock, peringatan                  |
| error          | `#EF4444` (red-500)                           | Tombol "Lewati", error state, status terlewat |
| background     | `gray-50` (`#F9FAFB`)                         | Laman utama                                   |
| card           | `white` (`#FFFFFF`)                           | Kartu obat, modal, panel                      |
| text normal    | `text-gray-900`                               | Teks utama                                    |
| text dark mode | `text-gray-100`                               | Teks utama di mode gelap                      |
| high contrast  | `bg-white text-black` / `bg-black text-white` | Mode Lansia                                   |

### Tipografi

| Elemen             | Kelas Tailwind                 |
| ------------------ | ------------------------------ |
| Heading            | `font-semibold`                |
| Body               | `text-base`                    |
| Reminder besar     | `text-3xl`                     |
| Tombol             | `text-lg font-medium`          |
| Mode Lansia teks   | `text-4xl`                     |
| Mode Lansia tombol | `h-20` (min-touch target 64px) |

### Spacing & Layout

| Elemen           | Kelas Tailwind      |
| ---------------- | ------------------- |
| Padding section  | `p-4`, `p-6`        |
| Gap antar elemen | `gap-4`             |
| Konten pusat     | `max-w-2xl mx-auto` |

### Tombol

| Variasi        | Kelas                                                     |
| -------------- | --------------------------------------------------------- |
| Tombol standar | `rounded-full min-h-12 px-6`                              |
| Tombol lansia  | `rounded-full h-20 min-h-[64px] px-8 text-lg font-medium` |
| Sudah Minum    | `bg-success text-white`                                   |
| Lewati         | `bg-error text-white`                                     |
| Snooze         | Tautan teks, tanpa latar                                  |

### Kontras & Aksesibilitas (WCAG AA Lansia)

- Teks normal: `text-gray-900` (terang) / `text-gray-100` (gelap mode).
- Mode Lansia: latar kontras tinggi `bg-white text-black` atau `bg-black text-white`.
- Ukuran sentuh minimum: 64 px (tombol lansia `h-20`).
- Fokus kerorel: `focus:ring-2 focus:ring-primary`.

### Catatan Implementasi

- Semua token di atas harus didefinisikan di `tailwind.config.js` (extend colors, fontSize, spacing, borderRadius, minHeight).
- Mode Lansia diaktifkan melalui class `.mode-lansia` pada `<html>` atau root, menimpa ukuran teks dan tombol.
- Warna error digunakan konsisten untuk validasi formulir dan status "Terlewat".

---

_Dokumen ini siap disimpan sebagai referensi desain untuk tim pengembangan IngatObat._
