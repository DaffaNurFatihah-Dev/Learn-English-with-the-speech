# FluentVoice — Tutor AI Berbicara Bahasa Inggris (PWA)

Aplikasi Progressive Web App (PWA) gratis untuk pembelajar Indonesia berlatih berbicara bahasa Inggris secara bilingual (mendukung input suara campuran Indonesia–Inggris dan suara balasan Multilingual Neural dalam satu karakter suara).

## Fitur Utama

- **100% Antarmuka Bahasa Indonesia**: Seluruh navigasi, penjelasan tata bahasa, arti kosakata, dan tips pelafalan IPA disusun khusus untuk pembelajar Indonesia.
- **Input Suara Bilingual (`MediaRecorder` → `gemini-3.5-flash-lite`)**: Bebas berbicara dalam bahasa Inggris, bahasa Indonesia, atau campuran (*code-switching*), lengkap dengan deteksi jeda otomatis (*silence detection*) dan evaluasi pelafalan langsung dari audio.
- **Output Suara Bilingual dalam 1 Karakter (`MultilingualNeural` via `/api/tts`)**: Menggunakan `@andresaya/edge-tts` (`Emma`, `Andrew`, `Ava`, `Brian`) sehingga 1 suara yang sama fasih melafalkan bahasa Inggris dan bahasa Indonesia secara bergantian tanpa memakai kuota Gemini API (dengan fallback otomatis ke `window.speechSynthesis`).
- **4 Mode Latihan Terstruktur & Kalibrasi CEFR (`A1`–`C2`)**:
  1. **Lab Shadowing & Pelafalan**
  2. **Roleplay Situasi Harian**
  3. **Debat Teknis & Akademik**
  4. **Nuansa, Idiom & Kefasihan Native**
- **Bank Kosakata & Catatan Koreksi Lokal (`localStorage`)** untuk latihan aktif tanpa biaya database.

## Cara Menjalankan di Lokal

1. Masuk ke folder proyek dan pasang dependensi:
   ```bash
   npm install
   ```
2. Salin `.env.example` menjadi `.env.local` (atau `.env`), lalu isi API key gratis dari Google AI Studio:
   ```env
   GEMINI_API_KEY=api_key_google_ai_studio_kamu
   ```
3. Jalankan server pengembangan:
   ```bash
   npm run dev
   ```
4. Buka `http://localhost:3000` menggunakan Google Chrome atau Microsoft Edge untuk dukungan mikrofon penuh.
