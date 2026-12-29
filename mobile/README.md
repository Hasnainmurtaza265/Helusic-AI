# HELUSIC AI Mobile

Expo / React Native companion app connected to the existing HELUSIC AI backend.

## Backend connection

The app defaults to the existing production API:
`https://helusic-backend.vercel.app`

To use another deployment, create `.env` in this folder:

```env
EXPO_PUBLIC_API_URL=https://your-backend-domain
```

Do not add API keys or database credentials to the mobile app. Those remain on the backend.

## Included mobile features

- Existing HELUSIC account login and signup, with session restoration and expiry handling.
- Existing AI chat endpoint and conversation persistence.
- Assistant, Code, Create, Explore and Research chat modes.
- Saved conversation list, open, pin, delete and new conversation actions.
- Website Studio connected to the existing authenticated website-builder endpoint, with an in-app HTML preview and copy action.
- Voice Studio text-to-speech using the device speech engine.
- Settings with account information, Privacy Policy and Terms of Service.
- Existing per-message 30-day retention policy displayed in Settings.

## Run locally

```bash
npm install
npx expo start
```

Scan the QR code using Expo Go. Website preview uses the native WebView module; if Expo Go reports a native-module mismatch, create a development build with EAS.

## Important limitations

- This is an early mobile companion, not yet a store-ready release.
- Voice Studio currently provides spoken playback (text-to-speech); microphone speech-to-text is not included yet.
- The app has not yet been built or tested on a physical Android device in this repository workflow.
- iOS release builds require macOS locally or an EAS cloud build.
