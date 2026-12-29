# HELUSIC AI Mobile

Expo / React Native companion app connected to the existing HELUSIC AI backend.

## Backend connection

The app defaults to the existing production API: `https://helusic-backend.vercel.app`.

To use another deployment, create `.env` in this folder:

```env
EXPO_PUBLIC_API_URL=https://your-backend-domain
```

Never add AI provider keys or database credentials to the mobile app. Those stay on the backend.

## Features

- Existing HELUSIC account login and signup, session restoration and expired-session handling.
- Existing AI chat endpoint, signed-in conversation persistence and saved history.
- Assistant, Code, Create, Explore and Research chat modes.
- Saved conversations: open, pin, delete and start a new conversation.
- Website Studio connected to the authenticated website-builder endpoint, with an in-app HTML preview and copy action.
- Voice Studio speech-to-text dictation (Urdu Pakistan / English toggle) and text-to-speech playback.
- Microphone dictation shortcut in the chat composer.
- Settings with account information, Privacy Policy, Terms of Service and the 30-day per-message retention explanation.

## Install dependencies and run

```bash
npm install
npx expo start
```

The native speech-recognition module requires a custom development or preview build; it is not available inside the standard Expo Go app. Build an installable Android APK with EAS:

```bash
npx eas-cli login
npx eas-cli build --platform android --profile preview
```

The APK build profile is defined in `eas.json`. After EAS completes, install the APK using the build page link.

## Release notes

- This is an early mobile companion, not yet a store-ready release.
- Native speech recognition availability and Urdu language support depend on the speech services installed on the device.
- The app has not yet been built or tested on a physical Android device in this repository workflow.
- iOS release builds require macOS locally or an EAS cloud build.
