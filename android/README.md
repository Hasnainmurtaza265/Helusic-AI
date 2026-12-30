# HELUSIC AI — Android Voice Companion (experimental)

This is the native Android companion for the HELUSIC AI workspace. It uses:
- OpenWakeWord Android port for free, on-device wake-word detection using ONNX Runtime (no API key).
- Android SpeechRecognizer for command transcription (availability/offline language support depends on the phone).
- The existing HELUSIC backend \`POST /api/chat\` for AI responses. The backend selects cloud AI when configured, otherwise its Ollama fallback.
- Android TextToSpeech for spoken replies.
- An optional, user-enabled Android Accessibility Service for explicit device actions.

## Setup

1. Install Android Studio and open this \`android/\` folder as a project.
2. Create a free Picovoice Console account and copy your AccessKey: https://console.picovoice.ai/
3. In Picovoice Console, train/download an Android keyword model for the phrase **Hey Helusic**. Put the downloaded \`.ppn\` file here:
   \`app/src/main/assets/hey-helusic_android.ppn\`
4. Create \`android/local.properties\` (this file is gitignored):
   \`\`\`properties
   PICOVOICE_ACCESS_KEY=YOUR_PRIVATE_ACCESS_KEY
   HELUSIC_API_BASE_URL=https://helusic-ai.vercel.app
   \`\`\`
   Replace the URL if your HELUSIC AI backend uses a different reachable HTTPS endpoint. Do not commit access keys.
5. Start the HELUSIC backend and make sure the phone can reach it.
6. Build and install the Android app. Open HELUSIC AI and grant microphone + notification permissions.
7. Tap **Enable device control**. Android Accessibility settings will open. Find **HELUSIC AI Device Control** and enable it yourself. Android displays its standard warning because Accessibility can interact with on-screen content.
8. Return to HELUSIC AI. Tap **Enable Hey Helusic** to start the visible foreground microphone service. For this first integration test, say **Hey Jarvis** (temporary built-in model). The custom **Hey HELUSIC** model still needs to be trained and added as an ONNX asset.

## Supported first-stage voice commands

Say **Hey Helusic**, then one of these commands:

- \`open YouTube\`, \`open WhatsApp\`, \`open Chrome\`, \`open Gmail\`, \`open Maps\`, \`open Instagram\`, \`open Spotify\`, \`open Play Store\`
- \`open settings\`, \`open Wi-Fi settings\`, \`open Bluetooth settings\`
- \`go home\`, \`go back\`, \`recent apps\`
- \`scroll down\`, \`scroll up\`
- \`tap Search\` (taps a matching visible label or accessible description)
- \`type hello there\` (types into the currently focused editable field)

Unknown requests continue to the HELUSIC AI backend. App names are currently a small explicit allowlist; additional apps can be added deliberately.

## Privacy and safety

- Accessibility is optional and must be enabled manually by the device owner in Android Settings.
- This first-stage service handles commands locally. It does not upload screen text, screenshots, or accessibility events to the HELUSIC backend.
- The service reads the active window only when a local tap, scroll, or type command is requested.
- Typing requires a text field to be focused first. The service does not press Send, submit payments, delete data, or confirm purchases.
- Do not use Accessibility to automate sensitive actions without a clear user confirmation flow. Further multi-step automation must add explicit confirmation for messages, purchases, account changes, and destructive actions.

## Current prototype flow

\`Enable Hey Helusic → foreground microphone service → offline “Hey Helusic” detection → Android speech recognition → local device-command router OR HELUSIC AI API → spoken reply → resume wake-word detection\`.

## Android limitations

- The Accessibility Service is part of this native Android companion project. It is not yet bridged into the separate Expo/React Native \`mobile/\` app.
- The service must be enabled manually. Android/OEM restrictions, force-stop, battery optimization, microphone privacy controls and permission revocation can interrupt operation.
- The current Android integration uses the built-in Hey Jarvis model only as a temporary smoke test. A custom Hey HELUSIC ONNX model must be trained, bundled, and tested before the app can listen for that exact phrase.
- Android SpeechRecognizer may use network services; fully offline transcription depends on device speech services and installed language packs.
- This is an experimental starter, not a verified release build. Build and test on a physical Android device before relying on it.
