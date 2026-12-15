# Tocaito (`nfc.novu.works`) — Cross-Platform Mobile & Physical NFC Tap Experience

[![Live Demo](https://img.shields.io/badge/demo-nfc.novu.works-0f172a?style=flat-square)](https://nfc.novu.works)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white)
![Capacitor](https://img.shields.io/badge/Capacitor%208-119EFF?style=flat-square&logo=capacitor&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-FFCA28?style=flat-square&logo=firebase&logoColor=black)
![Autonomous Agent](https://img.shields.io/badge/Agent--Assisted-.Jules%20%2B%20Playwright-10b981?style=flat-square)

> *"What if a physical ring, wristband, or studio token could connect physical objects with digital play through a single contactless tap?"*

**Live Interactive Prototype:** **[nfc.novu.works](https://nfc.novu.works)** · [Explore Procedural Physics & NFC on Novu Works](https://novu.works/#nfc-platform)  
**Maker:** **Fabián Vélez Vicente** (`@eresfavolosx`)

---

## ✨ The Concept
Digital interaction is too often trapped behind glass screens and static QR codes. **Tocaito** ("a gentle tap" in Puerto Rican Spanish) is a cross-platform mobile and physical **NFC tap experience** prototyped to connect physical objects—wristbands, badges, vinyl records, and collectibles—with **digital play** and live community storytelling.

---

## ⚙️ The Technology
- **Platforms** — This checkout includes the iOS Capacitor project and the web app. Web NFC requires a compatible browser and hardware. No native Android project is tracked here.
- **Co-Built with an Autonomous Coding Agent (`.Jules/` & `verification.py`):** Prototyped and iteratively hardened in collaboration with an autonomous coding agent (`.Jules/bolt.md` for performance, `.Jules/palette.md` for tactile UX & accessibility, and `.Jules/sentinel.md` for XSS/security auditing) alongside an automated **Python + Playwright** verification suite (`verification.py`).
- **Tactile & Procedural Physics Integration:** Paired on **[novu.works](https://novu.works)** with interactive 60 FPS procedural particle physics, 6DoF spatial card tilt, and binary NDEF/vCard 3.0 payload serialization.

---

## 🌱 The Impact
- Bridges atoms and bits in under **0.4 seconds**—allowing creators, event hosts, and players to reprogram physical NFC tokens over the air in real time without reflashing the underlying silicon.

---

## 🚀 Quick Start (Open-Source Experiment)

```bash
git clone https://github.com/eresfavolosx/NFC.git
cd NFC
npm ci
npm run dev
```

## Release verification

Run `npm test` and `npm run build` for the root site. For the portfolio snapshot at `subdomains/nfc/`, use `npm run build -- --base=./`. Copy the complete `dist/` together, including the generated `sw.js` with its versioned asset list. Each installation maintains its own offline cache. Offline reload requires a successful first installation. Sign-in and external links still require a connection.

On a test device, use a disposable tag. Confirm a write, read the same URL back, deny permission and retry. Reload offline after the first successful visit and check that the app recovers when connectivity returns. Verify the Swift package versions in Xcode before distribution.

## Browser storage and recovery

Links, tags and local edits belong to the current browser and site. Signing in on a second device does not copy this local data. Keep one editing tab open at a time.

- A storage warning means that changes are still pending. Keep the tab open, check browser permissions and free space, then use **Retry save**. Avoid clearing site data.
- If a different saved version is detected, copy your unsaved edits privately and review the newer version before reapplying them. This check happens immediately before a write. Browser storage has no atomic compare-and-swap, so simultaneous writes can still race.
- An unreadable record stays in place. Use a trusted local recovery process before resetting anything. Keep the browser record private because it can contain sensitive account settings.
