# LedgerLoop Android Companion & Home-Screen Widget

This directory contains the native Kotlin Android app wrapper and home-screen widget (`AppWidgetProvider`) for LedgerLoop.

## Features Included
- **Standalone Phone App**: Loads the deployed LedgerLoop web application with persistent cookies and local storage (stays logged in across app launches, protected by Quick PIN lock and configurable inactivity auto-logout).
- **Android Home-Screen Widget (`LedgerLoopWidgetProvider.kt`)**:
  - Displays live streak days, `X/3` daily expense check-ins, and monthly spend.
  - Provides 1-tap `+ Expense` (`/?quick=expense`) and `Habits` (`/?quick=habits`) deep-link buttons.
  - Receives live updates automatically from the app via `window.LedgerLoopAndroid.syncWidgetData(...)`.

## Option 1: Install Instantly Without Android Studio (PWA)
1. Open LedgerLoop in **Chrome on Android**.
2. Tap **Phone App & Widgets** in the sidebar (or Chrome **⋮ Menu → Install app**).
3. LedgerLoop installs as a standalone home-screen app with offline caching and long-press icon shortcuts (`Add Expense`, `Habits`, `Investments`, `Savings Jars`).

## Option 2: Compile Signed `.apk` with Native Home-Screen Widget
1. Open `android-companion/` in **Android Studio** (or install Android SDK + JDK 17).
2. Copy `/public/pwa-512x512.png` to `app/src/main/res/mipmap-xxxhdpi/ic_launcher.png` (or generate launcher icons via Android Studio Image Asset tool).
3. Run:
   ```bash
   cd android-companion
   ./gradlew assembleRelease
   ```
4. Install `app/build/outputs/apk/release/app-release.apk` on your Android phone, then long-press your home screen → **Widgets** → **LedgerLoop Daily Tracker**.
