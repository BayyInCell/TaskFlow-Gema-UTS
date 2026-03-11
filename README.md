# 🚀 TaskFlow - Personal Task Manager

Aplikasi *full-stack* manajemen tugas harian yang dirancang dengan antarmuka modern bertema gelap (*dark mode*) dan mengedepankan isolasi data pengguna secara aman.

Proyek ini dikembangkan untuk memenuhi tugas **Ujian Tengah Semester** mata kuliah **Pengembangan Aplikasi Berbasis Platform**.

---

## 👨‍💻 Identitas Pengembang
* **Nama:** Gema Rais Akbar Pratama
* **NPM:** 247006111107
* **Kelas:** D
* **Program Studi:** Informatika, Fakultas Teknik, Universitas Siliwangi

## 🛠️ Tumpukan Teknologi (Tech Stack)
* [cite_start]**Frontend:** Vanilla HTML5, CSS3, JavaScript (Fetch API, DOM Manipulation)
* [cite_start]**Backend:** Node.js, Express.js
* [cite_start]**Keamanan:** JSON Web Token (JWT) dengan fitur Auto-Refresh Token, Enkripsi Password menggunakan `bcryptjs`.
* **Database:** In-Memory Storage (JSON/Array sementara untuk keperluan demonstrasi lokal)

## ✨ Fitur Utama & Best Practices
1. [cite_start]**Secure Authentication:** Register, Login, Refresh Token, dan Logout terlindungi penuh.
2. **Auto-Refresh JWT:** Sesi frontend tidak akan tiba-tiba terputus berkat logika *interceptor* pembaruan token di latar belakang.
3. **Data Isolation (CRUD):** Setiap pengguna hanya dapat mengakses dan mengelola *task* (tugas) milik mereka sendiri (`userId` validation).
4. **Smart Dashboard:** Perhitungan statistik tugas secara *real-time* dengan animasi *counter*.
5. **Debounce Search & Filters:** Pencarian instan dan filter multi-kriteria tanpa membebani server secara berlebihan.
6. **XSS Protection:** Pengamanan input dan output dengan teknik *escaping* string di sisi klien.

## 💻 Cara Menjalankan Aplikasi Secara Lokal
Pastikan Anda sudah menginstal **Node.js** di perangkat Anda.

**1. Clone Repositori:**
```bash
git clone [https://github.com/BayyInCell/TaskFlow-Gema-UTS.git](https://github.com/BayyInCell/TaskFlow-Gema-UTS.git)
cd TaskFlow-Gema-UTS
2. Jalankan Backend (Server API):

Bash
cd backend
npm install
node server.js
(Server akan berjalan di http://localhost:3000)

3. Jalankan Frontend (User Interface):

Buka folder frontend di VS Code.

Jalankan file index.html menggunakan ekstensi Live Server atau buka file HTML langsung di browser.
