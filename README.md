# BrainTrain

Bilingual (**Hungarian / English**) adaptive cognitive training application for Web and Android — offline-first, with **no login** and **no payment/paywall**.

---

## Key Features

- **21 Interactive Cognitive Games** built on a unified 2D Canvas `ExerciseEngine` with warmup rounds, dynamic score multipliers, and adaptive in-game difficulty scaling across 4 cognitive domains:
  - **Memory:** `PathFinder`, `PathFinderReverse`, `Memoflow`, `Memobox`, `Shuffler`, `WordSymbolMemory`, `WordMemoBox`
  - **Attention:** `QuantumLeap`, `ColorCraze`, `QuickSwitch`
  - **Reasoning:** `Rotator`, `FormFusion`, `MissingLink`, `Formula`
  - **Speed:** `Symbolism`, `MathBlitz`, `ChainReaction`, `AlphabetSoup`, `Wordsmith`, `VerbalVoyager`, `Parita`
- **Adaptive Personalization Engine:** Cognitive onboarding & cycle assessments, 25-item CFQ self-evaluation, piecewise-linear age-group histogram normalization, complementary domain weighting, "sandwich" session workout ordering, closed-loop post-workout difficulty transitions, personal goal prediction, and Brain Level (`1..20`).
- **Offline-First & Fully Unlocked:** Zero registration, sign-in, OAuth, or subscription walls. All progress, domain scores, and cycle history are stored locally in IndexedDB (with `localStorage` fallback) and support JSON export/import.
- **Full Bilingual UI (EN / HU) & Accessibility:** Instant live switching between English and Hungarian, light/dark themes, plus Colorblind and Dyscalculia filters.
- **Android Packaging (Capacitor):** Portrait-locked Android WebView application (`com.braintrain.app`) packaged as a signed Release APK.

---

## Android APK Download

Pre-built, signed Release APKs are published under **GitHub Releases**:

- [BrainTrain v1.0.0 — Releases](https://github.com/kicsirigo/BrainTrain/releases/tag/v1.0.0) (`BrainTrain-v1.0.0-release.apk`)

---

## Development & Testing

### Web (TypeScript + React + Vite + Vitest + Playwright)

```bash
npm install
npm run build       # Type-check (tsc --noEmit) & production Vite build
npm test            # Vitest unit & integration test suite (44 files, 243 tests)
npm run test:e2e    # Playwright real-browser E2E suite (port 4173)
```

### Android Release APK (Capacitor + Gradle, JDK 21)

```bash
npm run build
npx cap sync android
cd android
./gradlew testDebugUnitTest testReleaseUnitTest assembleRelease
```

To verify a built Release APK (`apksigner verify`, `aapt2 dump badging`, and bundled web assets check):

```bash
./scripts/verify-apk.sh release-artifacts/BrainTrain-v1.0.0-release.apk
```
