# BrainTrain

Kétnyelvű (**magyar / angol**) adaptív kognitív tréningalkalmazás weben és Androidon (offline-first, bejelentkezés és fizetés nélkül).

Bilingual (**Hungarian / English**) adaptive cognitive training application for Web and Android (offline-first, no login, no payment/paywall).

---

## Főbb funkciók / Key Features

- **21 interaktív kognitív játék** 4 kognitív doménben (*Sebesség / Speed, Következtetés / Reasoning, Figyelem / Attention, Memória / Memory*), egységes 2D Canvas `ExerciseEngine` és dinamikus szorzó/szintléptető rendszerrel:
  - *Memory:* `PathFinder`, `PathFinderReverse`, `Memoflow`, `Memobox`, `Shuffler`, `WordSymbolMemory`, `WordMemoBox`
  - *Attention:* `QuantumLeap`, `ColorCraze`, `QuickSwitch`
  - *Reasoning:* `Rotator`, `FormFusion`, `MissingLink`, `Formula`
  - *Speed:* `Symbolism`, `MathBlitz`, `ChainReaction`, `AlphabetSoup`, `Wordsmith`, `VerbalVoyager`, `Parita`
- **Adaptív személyre szabás:** Kognitív szintfelmérő, 25 tételes CFQ önértékelés, hisztogram-alapú normalizáció, komplementer domén-súlyozás, szendvics-sorrendezésű napi edzésterv, zárt hurkú nehézségszabályozás és Agyszint (`1..20`).
- **Teljesen helyi és azonnali működés:** Nincs regisztráció, bejelentkezés, OAuth, előfizetés vagy paywall. Minden adat helyben tárolódik (IndexedDB + localStorage fallback, JSON export/import).
- **Kétnyelvűség (HU / EN):** Azonnali nyelvváltás a felületen, akadálymentesítési szűrőkkel (színtévesztés, diszkalkulia) és világos/sötét témával.
- **Android alkalmazás (Capacitor):** Portré módra rögzített natív Android WebView csomagolás, letölthető aláírt **Release APK** a **GitHub Releases** alatt.

---

## Fejlesztés és Tesztelés / Build & Tests

### Web (TypeScript + React + Vite + Vitest + Playwright)

```bash
npm install
npm run build       # tsc --noEmit && vite build
npm test            # Vitest unit & integration suite
npm run test:e2e    # Playwright real-browser E2E test (port 4173)
```

### Android Release APK (Capacitor + Gradle, JDK 21)

```bash
npm run build
npx cap sync android
cd android
./gradlew testDebugUnitTest testReleaseUnitTest assembleRelease
```

Aláírt APK ellenőrzése (`apksigner`, `aapt2`, `unzip`):

```bash
./scripts/verify-apk.sh release-artifacts/BrainTrain-v1.0.0-release.apk
```
