# HELUSIC AI Mobile

React Native app powered by Expo. It connects to the existing HELUSIC AI Express backend; it does not create a second database or duplicate AI service.

## Setup

1. Install Node.js LTS.
2. From this folder run `npm install`.
3. Copy `.env.example` to `.env` and set `EXPO_PUBLIC_API_URL` to the deployed HELUSIC backend URL (no trailing slash).
4. Run `npx expo start` and scan the QR code with Expo Go.

## Current starter features

- Sign in and sign up using the existing backend.
- Auth token and profile persisted on the device.
- Chat with HELUSIC AI using the existing `POST /api/chat` endpoint.
- Load and reopen saved conversations from MongoDB.

## Notes

- This is an initial React Native starter, not a finished store release.
- The existing `android/` folder is a separate experimental native Android voice companion; this `mobile/` folder is the Expo / React Native app.
- Add the deployed backend URL to `.env` locally. Do not commit private keys or production secrets.
- Build and test on a physical Android device before release. iOS requires macOS or an EAS cloud build.
