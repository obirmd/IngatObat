# IngatObat 🕐💊

Aplikasi pengingat minum obat berbasis **Next.js App Router** dan **TypeScript**.

## Tech Stack

- [Next.js 14](https://nextjs.org/) — App Router
- [TypeScript](https://www.typescriptlang.org/)
- [Tailwind CSS](https://tailwindcss.com/)
- [Prisma](https://www.prisma.io/) — skema di `src/prisma`

## Struktur Folder

```
src/
├── app/          # Route App Router (layout.tsx, page.tsx, globals.css)
├── components/   # Komponen React yang dapat dipakai ulang
├── lib/          # Helper, tipe, dan util
└── prisma/       # Skema Prisma
```

## Menjalankan

```bash
npm install
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000).

## Perintah

| Perintah        | Deskripsi               |
| --------------- | ----------------------- |
| `npm run dev`   | Jalankan server dev     |
| `npm run build` | Build produksi          |
| `npm start`     | Jalankan build produksi |
| `npm run lint`  | Jalankan ESLint         |

## Alias Impor

Gunakan `~/*` yang mengarah ke `src/*`:

```ts
import { MedicineCard } from '~/components/MedicineCard'
```

## Prisma

Skema awal ada di `src/prisma/schema.prisma`. Untuk mengaktifkan database:

```bash
npm install prisma @prisma/client
npx prisma generate
```
