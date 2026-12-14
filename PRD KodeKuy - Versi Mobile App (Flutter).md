# **Product Requirements Document (PRD): KodeKuy — Aplikasi Belajar Coding Pemula (Versi Web PWA)**

## **1\. Informasi Dokumen & Ringkasan Eksekutif**

| Atribut | Detail Spesifikasi   |
| :---- | :---- |
| **Nama Produk** | KodeKuy — Aplikasi Belajar Coding Pemula |
| **Versi Dokumen** | v1.0 Final (Spesifikasi MVP Web PWA sesuai Laporan Pengembangan BMC) |
| **Platform Target** | Progressive Web App (PWA) Mobile-First (Peramban HP Android, iOS & Desktop) |
| **Tim Pengembang** | Muhammad Nur Hadi, James Martyno Susanto, M Pasha Al Falaqi, Muktabar Zaki Pramana, Farrel Aubrey R. (Program Studi Teknologi Informasi, Pendidikan Vokasi Universitas Brawijaya) |
| **Dosen Pembimbing** | Myro B. Persijn, S.Sos., MM (Kelas T3C — 2026\) |
| **Status Proyek** | Go Bersyarat — Persiapan Validasi Pasar & Pembangunan Prototipe MVP Web PWA |

**KodeKuy** adalah aplikasi edukasi pemrograman berbasis **Progressive Web App (PWA)** yang dirancang khusus untuk pemula di Indonesia dengan memadukan pendekatan *micro-learning* dan gamifikasi. Aplikasi ini bertujuan mengubah anggapan umum bahwa belajar pemrograman merupakan kegiatan yang menakutkan, mahal, dan membosankan menjadi aktivitas harian yang ringan, interaktif, dan mudah dilakukan langsung dari peramban ponsel pintar (HP) tanpa memerlukan laptop.  
Dengan *positioning* sebagai **"teman belajar ngoding harian yang ringan, seru, dan berbahasa Indonesia santai"**, KodeKuy menghadirkan tiga fitur utama dalam satu pengalaman web progresif yang ringan:

> * **Micro-Learning Berbahasa Indonesia Santai:** Materi pemrograman web dasar (HTML dan CSS) dipecah menjadi 20–30 level kecil yang ringkas dan mudah dipahami dalam waktu beberapa menit per sesi.  
> * **Latihan Interaktif Ramah Layar HP:** Pengguna berlatih melalui kuis pilihan ganda, penyusunan blok kode, dan pelengkapan baris kode dengan pratinjau hasil yang langsung tampil di peramban HP tanpa memerlukan *compiler* berat.  
> * **Gamifikasi Berbasis Kebiasaan:** Dukungan sistem 5 nyawa (*hearts*), *streak* harian, papan peringkat liga mingguan, serta pendampingan karakter maskot **Bito** untuk menjaga konsistensi dan motivasi belajar.

## **2\. Latar Belakang Masalah & Segmen Pengguna**

### **2.1 Pernyataan Masalah (Problem Statement)**

Pelajar dan pemula di Indonesia yang tertarik mempelajari dasar pemrograman menghadapi empat hambatan utama: (1) mayoritas materi berkualitas menggunakan bahasa Inggris teknis yang sulit dipahami pemula; (2) biaya kursus atau bootcamp pemrograman relatif mahal bagi pelajar dan mahasiswa; (3) keterbatasan kepemilikan perangkat keras karena banyak siswa SMA/SMK maupun mahasiswa awal belum memiliki laptop; serta (4) format mengetik program panjang sangat tidak nyaman dilakukan pada layar ponsel berukuran kecil.

### **2.2 Profil Segmen Pengguna (User Personas)**

| Segmen Pengguna | Karakteristik & Hambatan Utama | Kebutuhan Produk | Prioritas   |
| :---- | :---- | :---- | :---- |
| **Pelajar SMA/SMK** | Membutuhkan latihan tambahan di luar kelas yang singkat dan tidak membosankan; mayoritas hanya mengandalkan HP dan belum memiliki laptop. | Akses web ringan langsung dari browser HP tanpa unduhan berat, gratis, dan berbentuk permainan. | Utama (Primary) |
| **Mahasiswa Pemula (IT & Non-IT)** | Mahasiswa jurusan IT tingkat awal maupun non-IT yang ingin mengenal dasar pemrograman dengan biaya terjangkau. | Kurikulum HTML/CSS terstruktur berbahasa Indonesia dan bukti proyek portofolio mini. | Utama (Primary) |
| **Pemula Umum / Career Switcher** | Pengguna yang ingin mencoba belajar coding atau beralih ke bidang teknologi tanpa harus mengikuti kursus mahal. | Sesi belajar harian singkat dengan hasil pratinjau visual yang langsung terlihat. | Utama (Primary) |
| **Guru TIK** | Membutuhkan sarana latihan tambahan bagi siswa yang mudah diakses tanpa instalasi rumit di HP siswa maupun komputer sekolah. | Tautan PWA lintas perangkat yang mudah dibagikan dan dipantau capaian levelnya. | Pendukung & Mitra |

## **3\. Tujuan Bisnis, Kelayakan & Metrik Keberhasilan (SMART KPI)**

### **3.1 Sasaran Bisnis & Model Keuangan MVP**

Berdasarkan studi kelayakan awal pada laporan BMC, pengembangan MVP KodeKuy memiliki struktur biaya rendah karena menggunakan arsitektur Web PWA dan belum membebankan biaya pendaftaran akun pengembang Google Play Store pada tahap awal. Dengan estimasi investasi awal sekitar **Rp1.000.000** (domain dan persiapan awal) serta biaya operasional rutin sekitar **Rp250.000 per bulan**, titik impas (*break-even point*) berada pada pendapatan sekitar **Rp250.000 per bulan**.

| Skenario Pengguna Aktif | Asumsi Konversi Koin | Asumsi Konversi Sertifikat | Estimasi Pendapatan / Bulan   |
| :---- | :---- | :---- | :---- |
| **Skenario Dasar (500 Pengguna Aktif)** | 1% (5 transaksi @ Rp10.000 \= Rp50.000) | 0,5% (2–3 transaksi @ Rp35.000 ≈ Rp87.500) | \~Rp137.500 (Belum mencapai titik impas; perlu optimasi) |
| **Skenario Target (1.000 Pengguna Aktif)** | 3% (30 transaksi @ Rp10.000 \= Rp300.000) | 1% (10 transaksi @ Rp35.000 \= Rp350.000) | **Rp650.000** (Di luar pendapatan iklan; melampaui titik impas) |

### **3.2 Indikator Keberhasilan Utama (SMART KPI)**

> 1. **Validasi Pra-MVP (Minggu 1–2):** Mengumpulkan minimal 30–50 responden survei kebutuhan dan kesediaan membayar (*willingness to pay*) dari kalangan pelajar dan mahasiswa sebelum peluncuran prototipe.  
> 2. **Kesiapan Rilis Prototipe Web PWA (Minggu 4):** Menyelesaikan aplikasi Web PWA fungsional yang memuat minimal 10 level pertama HTML/CSS dasar lengkap dengan sistem nyawa, *streak*, dan alat analitik.  
> 3. **Akuisisi Penguji Awal (Minggu 5–6):** Mendapatkan 100–200 penguji awal melalui penyebaran tautan PWA di media sosial, komunitas IT kampus, himpunan mahasiswa, dan jejaring guru TIK.  
> 4. **Tingkat Penyelesaian Awal (Activation Rate):** Minimal **40%** pengguna baru berhasil menyelesaikan Level 1 pada empat minggu pertama pasca-rilis MVP.  
> 5. **Retensi Hari ke-7 (D7 Retention):** Minimal **15%** pengguna tetap kembali aktif belajar pada hari ketujuh setelah pertama kali menggunakan aplikasi.  
> 6. **Konversi Monetisasi:** Minimal **3%** pengguna aktif melakukan pembelian paket koin dalam empat minggu pertama pasca-rilis MVP.

### **3.3 Kriteria Keputusan Go / No-Go & Rencana Cadangan**

> * **Keputusan Go (Lanjut ke Tahap Lanjut):** Proyek dilanjutkan setelah MVP apabila retensi hari ke-7 mencapai sekitar 15% atau lebih dan terbukti terdapat pengguna yang bersedia membayar.  
> * **Rencana Cadangan (Pivot Monetisasi):** Apabila retensi pengguna baik tetapi konversi pembelian koin jauh di bawah target 3%, fitur gratis diperluas dan sumber pendapatan digeser ke iklan ringan non-intrusif serta penjualan sertifikat portofolio.  
> * **Keputusan No-Go (Penundaan):** Apabila tingkat retensi dan minat bayar sama-sama rendah setelah dilakukan beberapa kali iterasi perbaikan materi.

## **4\. Ruang Lingkup Produk (Scope & Phasing)**

| Masuk Ruang Lingkup (In-Scope — Fase MVP Web PWA) | Di Luar Ruang Lingkup (Out-of-Scope — Tahap Lanjut)   |
| :---- | :---- |
| Aplikasi berbasis Progressive Web App (PWA) ringan yang dapat langsung diakses via peramban HP dan dipasang ke layar utama (*Add to Home Screen*). | Publikasi aplikasi *native* di Google Play Store atau App Store (baru dipertimbangkan pada tahap lanjut setelah retensi terbukti). |
| Kurikulum HTML dan CSS dasar sebanyak 20–30 level (dengan 10 level pertama sebagai rilis awal MVP pada Minggu ke-4). | Bahasa pemrograman yang membutuhkan *compiler* atau *runtime* berat seperti JavaScript, Python, Java, atau C++. |
| Tiga format latihan ringan ramah layar kecil: kuis pilihan ganda, susun blok kode, dan melengkapi baris kode. | Mengetik program panjang secara manual di ponsel. |
| Pratinjau visual langsung hasil kode HTML/CSS menggunakan mesin peramban bawaan perangkat pengguna (*sandboxed iframe*). | *Cloud compiler* atau eksekusi kode di sisi server. |
| Gamifikasi inti: 5 nyawa, *streak* harian, liga mingguan, poin, dan interaksi maskot Bito. | Fitur sosial kompleks seperti forum diskusi terbuka atau obrolan antar-pengguna. |
| Monetisasi Freemium: toko paket koin (Rp5.000–Rp15.000), sertifikat portofolio berbayar (Rp25.000–Rp50.000) dengan tautan proyek mini, serta iklan ringan di luar latihan. | Langganan bulanan tanpa iklan (dipertimbangkan setelah retensi terbukti) serta sertifikasi kompetensi resmi lembaga negara. |

## **5\. Spesifikasi Kebutuhan Fungsional (Functional Requirements)**

### **Epic 1: Autentikasi, Onboarding & Manajemen Profil**

> * **FR-1.1 Registrasi & Login Ringan:** Sistem menyediakan opsi masuk menggunakan akun Google atau email dengan pengumpulan data pribadi seminimal mungkin sesuai kebutuhan layanan (nama panggilan, email, dan progres belajar).  
> * **FR-1.2 Onboarding Cepat ke Level 1:** Pengguna baru langsung diarahkan mencoba Level 1 yang sangat mudah guna membangun rasa percaya diri awal sebelum diminta melengkapi detail profil, sehingga mencegah pengguna cepat berhenti di awal.  
> * **FR-1.3 Halaman Profil & Portofolio:** Menampilkan ringkasan statistik pengguna meliputi total poin, jumlah hari *streak* aktif, peringkat liga mingguan, tautan proyek mini yang telah ditayangkan, serta daftar sertifikat yang diraih.

### **Epic 2: Kurikulum Micro-Learning & Mesin Latihan Interaktif**

> * **FR-2.1 Peta Level Berjenjang:** Kurikulum HTML dan CSS dasar disusun dalam 20–30 level pendek (10 level pertama tersedia pada MVP). Level berikutnya terbuka secara otomatis setelah pengguna menyelesaikan level sebelumnya, kecuali dibuka melalui fitur jalan pintas koin.  
> * **FR-2.2 Format Latihan 1 — Kuis Pilihan Ganda:** Menampilkan pertanyaan konseptual singkat berbahasa Indonesia santai mengenai tag HTML atau properti dasar CSS dengan 3–4 pilihan jawaban.  
> * **FR-2.3 Format Latihan 2 — Susun Blok Kode:** Pengguna menyusun potongan blok sintaks yang diacak ke dalam area susun kode menggunakan interaksi ketuk (*tap-to-place*) atau seret (*drag-and-drop*) agar nyaman digunakan di layar HP berukuran kecil.  
> * **FR-2.4 Format Latihan 3 — Melengkapi Baris Kode:** Menampilkan potongan kode HTML/CSS dengan bagian tag, atribut, atau nilai yang dikosongkan untuk dilengkapi oleh pengguna dari pilihan token yang tersedia.  
> * **FR-2.5 Validasi & Pratinjau Hasil Langsung di Peramban:** Saat tombol **"Periksa Jawaban"** ditekan, sistem memvalidasi kebenaran kode dan langsung merender tampilan visual hasilnya di peramban HP menggunakan elemen *sandboxed iframe* tanpa memerlukan *compiler* server.  
> * **FR-2.6 Umpan Balik Edukatif Instan:** Jika jawaban benar, sistem menampilkan pesan apresiasi dari maskot Bito dan menambahkan poin; jika jawaban salah, sistem mengurangi 1 nyawa serta menampilkan penjelasan singkat mengenai letak kesalahan agar pengguna tidak frustrasi.

**Contoh Ilustrasi Soal Susun Blok Kode (Level 2 — Judul dan Paragraf):**

Instruksi: Susun blok kode di bawah ini agar muncul judul halaman "Halo Dunia"  
Blok Tersedia : \[ \</h1\> \]   \[ \<h1\> \]   \[ Halo Dunia \]  
Susunan Benar : \<h1\>Halo Dunia\</h1\>  
Output Layar  : Pratinjau hasil browser menampilkan judul "Halo Dunia" secara langsung.

### **Epic 3: Sistem Gamifikasi & Interaksi Maskot Bito**

> * **FR-3.1 Sistem 5 Nyawa (Hearts):** Setiap pengguna memiliki kapasitas maksimal 5 nyawa. Setiap jawaban salah pada sesi latihan mengurangi 1 nyawa. Apabila nyawa habis (0), pengguna dapat menunggu pemulihan nyawa secara berkala atau menukarkan koin untuk pengisian instan.  
> * **FR-3.2 Pelacakan Streak Harian:** Sistem mencatat konsistensi belajar harian pengguna dengan menambah hitungan *streak* setiap kali minimal satu level diselesaikan pada hari tersebut.  
> * **FR-3.3 Liga Mingguan (Leaderboard):** Sistem menampilkan papan peringkat mingguan berdasarkan akumulasi poin belajar yang dapat diikuti secara gratis oleh seluruh pengguna untuk menjaga motivasi belajar.  
> * **FR-3.4 Maskot Bito & Pengingat Frekuensi Terbatas:** Karakter maskot Bito tampil pada layar beranda dan layar hasil dengan dialog kontekstual yang suportif, serta mendukung pengingat belajar harian (*Web Push Notification* / pengingat dalam aplikasi) dengan frekuensi terbatas agar tidak mengganggu pengguna.

### **Epic 4: Proyek Mini & Sertifikat Berbasis Portofolio**

> * **FR-4.1 Proyek Mini Akhir Jalur:** Di akhir jalur pembelajaran HTML/CSS dasar, pengguna dipandu membuat proyek mini berupa halaman profil atau portofolio sederhana.  
> * **FR-4.2 Penyematan Tautan Live Project:** Pengguna menayangkan proyek mini mereka lewat tautan publik (misalnya menggunakan layanan gratis GitHub Pages) dan menyematkan tautan tersebut pada sistem KodeKuy sehingga siapa pun dapat melihat hasil karya langsung.  
> * **FR-4.3 Penerbitan & Verifikasi Sertifikat Digital:** Sistem menghasilkan sertifikat digital berbayar (kisaran harga Rp25.000–Rp50.000) yang memuat nama pengguna, tautan *live project*, serta kode verifikasi atau QR code untuk memastikan keaslian. Sertifikat wajib mencantumkan keterangan jelas sebagai **bukti portofolio**, bukan sertifikasi kompetensi resmi.

### **Epic 5: Monetisasi Freemium, Toko Koin & Iklan Ringan**

> * **FR-5.1 Akses Belajar Inti Gratis:** Jalur belajar HTML/CSS dasar, fitur *streak* harian, dan liga mingguan dapat diakses secara gratis tanpa paywall wajib.  
> * **FR-5.2 Toko Koin & Jalan Pintas:** Pengguna dapat membeli paket koin (hipotesis harga Rp5.000–Rp15.000 per paket) untuk mengisi ulang nyawa saat habis atau membuka jalan pintas level.  
> * **FR-5.3 Integrasi Payment Gateway Lokal:** Pembayaran paket koin dan penebusan sertifikat di web diproses melalui penyedia layanan pembayaran lokal seperti **Midtrans** atau **Xendit** yang mendukung QRIS dan dompet digital pelajar.  
> * **FR-5.4 Penempatan Iklan Ringan Non-Intrusif:** Iklan ringan hanya ditampilkan kepada pengguna gratis pada halaman beranda atau jeda antar-level, dan **dilarang muncul di tengah sesi latihan** agar tidak mengganggu proses belajar.

### **Epic 6: Analitik Produk & Uji Kesediaan Membayar**

> * **FR-6.1 Pelacakan Funnel Monetisasi:** Sistem merekam jumlah pengguna yang membuka halaman toko koin, memilih opsi paket, hingga menyelesaikan pembayaran.  
> * **FR-6.2 Pengujian Perbandingan Harga Koin:** Sistem mendukung pembagian dua kelompok pengguna uji coba untuk membandingkan tingkat konversi dua variasi harga paket koin dalam kisaran Rp5.000–Rp15.000 pada fase MVP.  
> * **FR-6.3 Pemantauan Level Drop-Off:** Sistem analitik mencatat level tempat pengguna paling sering berhenti belajar sebagai dasar perbaikan materi kurikulum.

## **6\. Spesifikasi Antarmuka & Alur Pengguna (UI/UX)**

Antarmuka Web PWA KodeKuy menerapkan desain responsif *mobile-first* dengan menu navigasi bawah yang terdiri atas tiga tab utama: **Belajar**, **Liga**, dan **Profil**. Alur interaksi utama pada setiap level dirancang dalam tiga layar berikut:

| Layar Utama | Elemen Antarmuka (Wireframe BMC) | Interaksi & Transisi Pengguna   |
| :---- | :---- | :---- |
| **Layar 1: Beranda (Tab Belajar)** | • Bar status atas: Indikator *Streak* (contoh: 3 hari) & Nyawa (contoh: 5 dari 5\) • Banner Maskot Bito dengan sapaan: *"Yuk lanjut belajar\!"* • Daftar peta level vertikal: \[Level 1\] HTML Pertamaku, \[Level 2\] Judul dan Paragraf, \[Level 3\] (terkunci) • Menu navigasi bawah: Belajar \| Liga \| Profil | Mengetuk level yang terbuka langsung membuka Layar 2 (Latihan). Mengetuk ikon nyawa membuka halaman toko koin untuk pengisian ulang. |
| **Layar 2: Latihan** | • Judul level (contoh: *Level 2: Judul dan Paragraf*) & indikator nyawa (5 dari 5\) • Instruksi singkat: *"Susun blok kode agar muncul judul halaman"* • Pilihan blok kode: \[\<h1\>\] \[Halo Dunia\] \[\</h1\>\] • Area susun kode (tarik/ketuk blok ke sini) • Tombol aksi utama: **"Periksa jawaban"** | Pengguna menyusun blok kode tanpa mengetik manual di keyboard HP. Menekan tombol "Periksa jawaban" memicu validasi sintaks dan membuka Layar 3 (Hasil). |
| **Layar 3: Hasil** | • Pratinjau hasil render browser: judul **"Halo Dunia"** tampil di layar • Pesan Bito: *"Keren, kode kamu berhasil\!"* • Imbalan: **\+10 poin, streak bertambah** • Jika salah: penjelasan singkat & nyawa berkurang 1 • Tombol aksi: **"Lanjut ke level berikutnya"** | Jika benar, menekan tombol lanjut membuka level berikutnya dan kembali ke peta progres. Jika salah, pengguna dapat mencoba ulang selama nyawa masih tersisa. |

## **7\. Kebutuhan Non-Fungsional (Non-Functional Requirements)**

> * **Performa di HP Berspesifikasi Rendah:** Aplikasi wajib ringan dijalankan pada berbagai jenis ponsel berspesifikasi rendah. Pratinjau kode HTML/CSS dilakukan sepenuhnya di peramban sisi klien tanpa memanggil *compiler* berat, dan wajib diuji di beberapa tipe perangkat sebelum peluncuran.  
> * **Caching Offline via Service Worker:** Memanfaatkan teknologi *Service Worker* dan *Web App Manifest* agar aset antarmuka, karakter Bito, dan materi level yang telah dimuat tersimpan dalam *cache* lokal sehingga tetap ringan diakses pada jaringan internet yang tidak stabil.  
> * **Keamanan Sandbox Pratinjau Kode:** Pratinjau kode HTML/CSS pengguna dijalankan di dalam kontainer terisolasi (*sandboxed iframe*) untuk mencegah eksekusi skrip berbahaya yang dapat mengganggu keamanan sesi pengguna.  
> * **Perlindungan Data Pengguna & Legalitas:** Data pengguna yang dikumpulkan dibatasi sesuai kebutuhan layanan, disertai halaman **Kebijakan Privasi** dan persetujuan pengguna saat pendaftaran. Seluruh kurikulum, bank soal, dan karakter Bito dilindungi hak cipta tim, serta menyiapkan pengurusan Nomor Induk Berusaha (NIB) apabila pendapatan rutin telah terbentuk.