# HELUSIC AI — Android Voice Companion (experimental)

This is the native Android companion for the React web workspace. It uses:
- Porcupine on-device wake-word detection (microphone stays on-device until the wake word).
- Android SpeechRecognizer for command transcription (availability/offline language support depends on the phone).
- The existing HELUSIC backend `POST /api/chat` for AI responses. The backend selects cloud AI when configured, otherwise its Ollama fallback.
- Android TextToSpeech for spoken replies.

## Setup

1. Install Android Studio and open this `android/` folder as a project.
2. Create a free Picovoice Console account and copy your AccessKey: https://console.picovoice.ai/
3. In Picovoice Console, train/download an Android keyword model for the phrase **Hey Helusic**. Put the downloaded `.ppn` file here:
   `app/src/main/assets/hey-helusic_android.ppn`
4. Create `android/local.properties` (this file is gitignored):
   ```properties
   PICOVOICE_ACCESS_KEY=YOUR_PRIVATE_ACCESS_KEY
   HELUSIC_API_BASE_URL=http://192.168.1.10:4000
   ```
   Replace the URL with your backend server's reachable LAN address, or your HTTPS deployed backend URL. Do not commit access keys.
5. Start the HELUSIC backend and make sure the phone can reach it. For local Ollama fallback, keep Ollama and the backend running on the same computer and use that computer's LAN IP.
6. Build and install the Android app. Open HELUSIC AI, grant microphone + notification permissions, then tap **Enable Hey Helusic**. The ongoing notification indicates that the microphone foreground service is active.

## Current prototype flow

`Enable → foreground microphone service → offline “Hey Helusic” detection → Android speech recognition → POST /api/chat → Android text-to-speech → resume wake-word detection`.

## Android limitations and safety

- The service must be started while the app is visible and the user grants microphone permission. Android 12+ / 14+ restricts background starts of microphone foreground services; this app does not secretly auto-start microphone access after reboot.
- User can stop listening from the app or Android's foreground-service controls. The ongoing notification is intentional.
- Force-stop, battery optimization, OEM task killers, microphone privacy toggle, permission revocation, and OS policy can interrupt listening. No app can listen while the phone is powered off.
- Android SpeechRecognizer may use network services; fully offline transcription depends on device speech services and installed language packs. Wake-word detection itself is on-device.
- The wake-word model is not included in this repository; it must be downloaded for the exact phrase and Android target from Picovoice Console.
- This is an experimental starter, not yet a verified release build. Test on a physical Android device before relying on it.
