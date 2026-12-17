# Judul Pertunjukkan — Android App Build Guide

You can run or build this project for Android in two ways:

## 1. Instant Android App Install (PWA — Live Now)
The web application running on port `3000` is configured as a standalone Android Progressive Web App (`vite-plugin-pwa`, Web App Manifest, Service Worker, maskable 512×512 icon, 44px touch hitboxes, and offline E-Ticket wallet).
- Open the live app URL in **Chrome for Android**.
- Tap **Install Android App** (or Chrome menu `⋮` → **Install app**).
- To package the PWA for Google Play as a Trusted Web Activity (TWA), run `@bubblewrap/cli` against your deployed HTTPS URL.

## 2. Native Android APK / AAB (Kotlin + Jetpack Compose)
This folder (`android-app/`) contains a complete native Android Studio project targeting Android 7.0+ (`minSdk 24`, `targetSdk 35`) using Material 3 & Jetpack Compose:
1. Open the `android-app/` directory in **Android Studio**.
2. Verify `API_BASE_URL` in `app/build.gradle.kts` points to your deployed server URL.
3. Click **Build → Build Bundle(s) / APK(s) → Build APK(s)** (or run `./gradlew assembleRelease`).
