# Manual Book Generator

Aplikasi terminal-based untuk generate manual book dari aplikasi web dalam format PDF.

## Fitur

- 🔍 **Web Scraping**: Otomatis discover dan scrape halaman dari aplikasi web
- 🤖 **AI-Powered**: Generate penjelasan halaman menggunakan AI dengan multiple provider support
- 📸 **Screenshot**: Capture screenshot halaman untuk ilustrasi
- 📄 **PDF Generator**: Generate manual book dalam format PDF dengan penjelasan dan screenshot

## Supported AI Providers

- **Anthropic Claude** (Recommended)
- **OpenAI GPT**
- **GLM (Zhipu AI)** - Model: glm-4-flash
- **KIMI (Moonshot AI)** - Model: moonshot-v1-8k
- **OpenRouter** - Access to 100+ models (Claude, GPT, Llama, etc.)

## Prasyarat

- Node.js 18+
- API Key dari salah satu provider AI yang didukung

## Instalasi

```bash
# Install dependencies
npm install

# Copy environment file
cp .env.example .env

# Edit .env dan masukkan API key sesuai provider yang dipakai
# ANTHROPIC_API_KEY=your_key_here
# OPENAI_API_KEY=your_key_here
# GLM_API_KEY=your_key_here
# KIMI_API_KEY=your_key_here
# OPENROUTER_API_KEY=your_key_here

# Build project
npm run build
```

## Penggunaan

### Development Mode
```bash
npm run dev
```

### Production Mode
```bash
npm start
```

### Global Install
```bash
npm link
manual-generator
```

## Cara Kerja

1. **Input URL**: Masukkan URL aplikasi yang ingin di-generate manual book-nya
2. **Discover Pages**: Aplikasi akan otomatis discover halaman-halaman dalam aplikasi
3. **Scrape Content**: Setiap halaman di-scrape untuk mendapatkan konten, heading, button, dll
4. **Generate Explanation**: AI akan generate penjelasan untuk setiap halaman
5. **Screenshot**: Setiap halaman di-capture screenshot-nya
6. **Generate PDF**: Semua data digabungkan menjadi file PDF

## OpenRouter Setup

Jika menggunakan OpenRouter, kamu bisa:
1. Pilih model dari list yang tersedia (auto-fetch dari API)
2. Atau masukkan custom model ID (e.g., `anthropic/claude-3-opus`, `openai/gpt-4o`, `meta-llama/llama-3.1-70b`)

## Output

- **PDF**: `output/manual-{timestamp}.pdf`
- **Screenshots**: `screenshots/page-XXX-{full|thumb}.png`

## Struktur PDF

- Cover Page
- Table of Contents
- Untuk setiap halaman:
  - Page 1: Penjelasan, fitur, dan cara penggunaan
  - Page 2: Screenshot halaman

## Environment Variables

| Variable | Provider | Description |
|----------|----------|-------------|
| `ANTHROPIC_API_KEY` | Anthropic | API key untuk Claude |
| `OPENAI_API_KEY` | OpenAI | API key untuk GPT |
| `GLM_API_KEY` | GLM | API key untuk Zhipu AI |
| `KIMI_API_KEY` | KIMI | API key untuk Moonshot AI |
| `OPENROUTER_API_KEY` | OpenRouter | API key untuk akses multi-model |

## Dependencies

- `playwright`: Browser automation untuk scraping dan screenshot
- `pdf-lib`: Generate PDF
- `inquirer`: CLI interactive prompts
- `axios`: HTTP client
- `cheerio`: HTML parsing
- `dotenv`: Environment variables

## Lisensi

ISC