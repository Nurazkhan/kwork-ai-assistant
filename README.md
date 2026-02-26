# 🤖 Kwork AI Assistant — Chrome Extension

A Chrome extension that auto-generates professional freelance responses for [kwork.ru](https://kwork.ru) projects using **Google Gemini AI**. It reads the project description, combines it with your saved skills profile, and fills in the offer form automatically.

![Chrome Extension](https://img.shields.io/badge/Chrome-Extension-4285F4?logo=googlechrome&logoColor=white)
![Manifest V3](https://img.shields.io/badge/Manifest-V3-green)
![Gemini AI](https://img.shields.io/badge/Powered_by-Gemini_AI-8E75B2?logo=google&logoColor=white)

---

## ✨ Features

- 🔍 **Auto-extracts** project title, description, budget, and deadline from the page
- 🤖 **AI-powered responses** via Google Gemini API — tailored to each specific project
- 📝 **Auto-fills** both the order name and description textarea on the offer form
- 💾 **Saves your skills profile** locally — describe your experience once, use it every time
- 🎨 **Modern dark UI** with glassmorphism design
- 🔒 **Privacy-first** — your API key and skills stay in local Chrome storage, never sent to third parties

---

## 📸 How It Works

1. Open a Kwork offer page (`kwork.ru/new_offer?project=XXXXX`)
2. Click the extension icon
3. Hit **"Generate & Fill Response"**
4. The extension extracts the project info, generates a personalized offer via Gemini, and fills the form fields

---

## 🚀 Installation

### From Source (Developer Mode)

1. **Clone this repository:**
   ```bash
   git clone https://github.com/YOUR_USERNAME/kwork-ai-assistant.git
   ```

2. **Open Chrome** and navigate to:
   ```
   chrome://extensions
   ```

3. **Enable Developer Mode** (toggle in the top-right corner)

4. Click **"Load unpacked"** and select the cloned folder

5. **Pin the extension** to your toolbar for easy access

---

## ⚙️ Configuration

### 1. Get a Gemini API Key (Free)

1. Go to [Google AI Studio](https://aistudio.google.com/apikey)
2. Click **"Create API Key"**
3. Copy the key

### 2. Set Up the Extension

1. Click the extension icon → **Settings** tab
2. Paste your **Gemini API key**
3. Write your **skills and profile info** — this is what the AI uses to personalize your offers:

   ```
   Example:
   - Full-stack developer, 5 years experience
   - React, Node.js, Python, PostgreSQL
   - Built 50+ projects on Kwork
   - Portfolio: example.com
   - Specializing in web apps and Telegram bots
   ```

4. Click **Save Settings**

> 💡 **Tip:** The more detailed your skills description, the better the AI can match your experience to each project.

---

## 🧩 Project Structure

```
kwork-ai-assistant/
├── manifest.json       # Extension config (Manifest V3)
├── background.js       # Service worker — Gemini API integration
├── content.js          # Content script — DOM scraping & form filling
├── popup.html          # Extension popup UI
├── popup.css           # Dark glassmorphism styles
├── popup.js            # Popup logic & messaging
├── icons/
│   ├── icon16.png      # Toolbar icon
│   ├── icon48.png      # Extensions page icon
│   └── icon128.png     # Chrome Web Store icon
├── .gitignore
└── README.md
```

---

## 🏗️ Architecture

```
┌─────────────┐     extractTask      ┌────────────────┐
│   Popup UI  │ ──────────────────▶  │ Content Script  │
│  (popup.js) │ ◀──────────────────  │  (content.js)   │
│             │   task title + desc   │  Injected into  │
│             │                      │   kwork.ru      │
│             │   generateResponse   ├────────────────┤
│             │ ──────────────────▶  │  Background SW  │
│             │ ◀──────────────────  │ (background.js) │
│             │   generated text     │                 │
│             │                      │   ┌──────────┐  │
│             │   fillResponse       │   │ Gemini   │  │
│             │ ──────────────────▶  │   │ API      │  │
└─────────────┘                      │   └──────────┘  │
                                     └────────────────┘
```

---

## 🔧 Customization

### Change AI Response Style

Edit the `systemPrompt` in `background.js` to adjust:
- Response tone (formal, casual, confident)
- Length (number of paragraphs)
- Language preferences
- Specific formatting

### Update Page Selectors

If kwork.ru updates their page structure, edit the selector arrays in `content.js`:
- `titleSelectors` — for the order name input
- `textareaSelectors` — for the description textarea
- `descriptionSelectors` — for extracting the project description

---

## 🔒 Privacy & Security

- **API key** is stored in `chrome.storage.local` (never leaves your browser)
- **Skills profile** is stored locally in Chrome storage
- **No data** is sent to any server except the Gemini API (for response generation)
- **No analytics**, no tracking, no telemetry

---

## 📋 Supported Pages

| Page | URL Pattern | Features |
|------|-------------|----------|
| New Offer | `kwork.ru/new_offer?project=*` | ✅ Extract task + Auto-fill name & description |
| Project View | `kwork.ru/projects/*/view` | ✅ Extract task info |

---

## 🛠️ Tech Stack

- **Manifest V3** Chrome Extension API
- **Google Gemini 2.0 Flash** for text generation
- **Vanilla JS** — no frameworks, no build step
- **CSS** with custom properties and glassmorphism

---

## 📄 License

MIT License — feel free to use, modify, and distribute.

---

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request
