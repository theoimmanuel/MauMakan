# Panduan Deployment IaaS MauMakan (Ubuntu VM Azure)

Panduan ini mencakup deployment produksi MauMakan menggunakan **Docker Compose + Caddy Reverse Proxy (HTTPS otomatis)** di 1 Virtual Machine Ubuntu LTS yang terhubung ke **PostgreSQL Supabase**.

---

## 1. Arsitektur Container di VM
Di dalam 1 VM Linux berjalan 3 container pada satu *Docker Bridge Network*:
* **`caddy` (`caddy:2-alpine`):** Reverse proxy publik pada port `80` (HTTP) dan `443` (HTTPS otomatis via Let's Encrypt), meneruskan `/` ke `fe:3000` dan `/api/*` ke `be:3000`.
* **`fe` (`node:24-alpine`):** Server standalone Next.js 16 yang terisolasi pada jaringan internal Docker (`127.0.0.1:8080`).
* **`be` (`node:24-bookworm-slim`):** Server API Node.js + model AI ONNX `Xenova/multilingual-e5-small` (`127.0.0.1:3000`) dengan volume persisten `model-cache`.

---

## 2. Spesifikasi Wajib VM Azure DTETI (H-1 Presentasi)
* **Nama VM:** `reguler-kelompok-14`
* **VM Size:** `Standard_B2ls_v2` (2 vCPU, 4 GiB RAM)
* **OS:** Ubuntu Server 24.04 LTS
* **Disk:** 1 OS Disk Standard SSD maksimal 32 GiB
* **Networking:** 1 Public IP Standard SKU + NSG standar (buka Inbound Port `22`, `80`, dan `443`)

---

## 3. Cara Deploy ke VM Ubuntu

### Opsi A: Otomatis via Skrip `deploy-vm.sh`
1. Salin `.env.prod.example` menjadi `.env.prod` (jangan di-commit ke Git) lalu isi `DATABASE_URL` Supabase dan `DOMAIN` publik VM:
   ```bash
   cp .env.prod.example .env.prod
   nano .env.prod
   ```
2. Jalankan skrip deployment otomatis:
   ```bash
   sed -i 's/\r$//' deploy-vm.sh .env.prod Caddyfile
   bash deploy-vm.sh
   ```

### Opsi B: Manual via Docker Compose
```bash
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build
```

---

## 4. Verifikasi Deployment
Cek status kesehatan API, koneksi database Supabase, dan kesiapan model AI:
```bash
curl -fsS https://nwdc.indonesiacentral.cloudapp.azure.com/api/health
# Target respons: {"status":"ok","database":"ok","model":"ready"}
```

Akses aplikasi utama melalui browser (mendukung GPS lokasi otomatis via HTTPS):
* `https://nwdc.indonesiacentral.cloudapp.azure.com`
