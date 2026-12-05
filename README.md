# FluentVoice — Tutor AI Berbicara Bahasa Inggris (PWA)

Aplikasi Progressive Web App (PWA) gratis untuk membantu pembelajar Indonesia berlatih berbicara bahasa Inggris secara langsung dengan umpan balik tata bahasa, pelafalan IPA, dan bank kosakata lokal.

## Fitur Utama

- **100% Antarmuka Bahasa Indonesia**: Seluruh navigasi, penjelasan tata bahasa, arti kosakata, dan tips pelafalan dirancang untuk pembelajar Indonesia.
- **Arsitektur Hemat Biaya (Zero-Cost)**: Menggunakan Web Speech API bawaan browser (`SpeechRecognition` & `speechSynthesis`) dan penyimpanan lokal `localStorage`, hanya memanggil Gemini API (`gemini-4-hydrogen`) untuk evaluasi percakapan.
- **4 Mode Latihan Terstruktur**:
  1. **Lab Shadowing & Pelafalan** — Melatih ritme, intonasi, dan konsonan akhir.
  2. **Roleplay Situasi Harian** — Simulasi percakapan nyata dan respons spontan.
  3. **Debat Teknis & Akademik** — Menyusun argumen logis di bawah tekanan.
  4. **Nuansa, Idiom & Kefasihan Native** — Mengubah kalimat kaku menjadi ungkapan alami level C1–C2.
- **Kalibrasi CEFR (`A1`–`C2`)** & **Bank Kosakata / Catatan Koreksi** lokal.

## Cara Menjalankan di Lokal

1. Masuk ke folder proyek dan pasang dependensi:
   ```bash
   npm install
   ```
2. Salin `.env.example` menjadi `.env.local`, lalu isi API key gratis dari Google AI Studio:
   ```env
   GEMINI_API_KEY=api_key_google_ai_studio_kamu
   ```
3. Jalankan server pengembangan:
   ```bash
   npm run dev
   ```
4. Buka `http://localhost:3000` menggunakan Google Chrome atau Microsoft Edge untuk dukungan mikrofon penuh.
