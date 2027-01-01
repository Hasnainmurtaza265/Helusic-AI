package ai.helusic.mobile.voice

import ai.helusic.mobile.BuildConfig
import ai.helusic.mobile.MainActivity
import ai.helusic.mobile.auth.AuthStore
import ai.helusic.mobile.accessibility.DeviceCommandRouter
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import androidx.core.app.NotificationCompat
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale
import java.util.concurrent.Executors

/**
 * Continuous voice mode: no wake phrase is required.
 * SpeechRecognizer listens for one utterance, then is restarted after the
 * assistant finishes speaking. The foreground microphone notification remains
 * visible while this service is active.
 */
class WakeWordService : Service(), TextToSpeech.OnInitListener {
    private val mainHandler = Handler(Looper.getMainLooper())
    private val networkExecutor = Executors.newSingleThreadExecutor()
    private var speechRecognizer: SpeechRecognizer? = null
    private var textToSpeech: TextToSpeech? = null
    private var ttsReady = false
    private var handlingCommand = false
    private var recognitionInProgress = false
    private var serviceStopping = false

    private val restartListeningRunnable = Runnable {
        if (!serviceStopping && !handlingCommand) startSpeechRecognition()
    }

    override fun onCreate() {
        super.onCreate()
        createNotificationChannel()
        val notification = buildNotification("Starting continuous voice listening…")
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(
                NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
            )
        } else {
            startForeground(NOTIFICATION_ID, notification)
        }
        textToSpeech = TextToSpeech(this, this)
        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            updateNotification("Speech recognition is unavailable on this phone")
            return
        }
        createSpeechRecognizer()
        mainHandler.postDelayed({ startSpeechRecognition() }, 700L)
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        return START_STICKY
    }

    private fun createSpeechRecognizer() {
        try {
            speechRecognizer?.destroy()
            speechRecognizer = SpeechRecognizer.createSpeechRecognizer(this).also { recognizer ->
                recognizer.setRecognitionListener(object : RecognitionListener {
                    override fun onReadyForSpeech(params: android.os.Bundle?) {
                        recognitionInProgress = true
                        updateNotification("Listening continuously • speak naturally")
                    }

                    override fun onBeginningOfSpeech() {
                        updateNotification("Hearing you…")
                    }

                    override fun onRmsChanged(rmsdB: Float) {}
                    override fun onBufferReceived(buffer: ByteArray?) {}

                    override fun onEndOfSpeech() {
                        recognitionInProgress = false
                        updateNotification("Understanding your command…")
                    }

                    override fun onError(error: Int) {
                        recognitionInProgress = false
                        if (serviceStopping || handlingCommand) return
                        android.util.Log.w("HELUSIC_VOICE", "Speech recognition error=$error")
                        updateNotification(
                            if (error == SpeechRecognizer.ERROR_NO_MATCH ||
                                error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT
                            ) "Didn't hear a command • listening again…"
                            else "Voice service reconnecting…"
                        )
                        scheduleListeningRestart(1200L)
                    }

                    override fun onResults(results: android.os.Bundle?) {
                        recognitionInProgress = false
                        val command = results
                            ?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                            ?.firstOrNull()
                            ?.trim()
                        if (command.isNullOrBlank()) {
                            scheduleListeningRestart(700L)
                        } else {
                            android.util.Log.i("HELUSIC_VOICE", "Voice command received")
                            askHelusic(command)
                        }
                    }

                    override fun onPartialResults(partialResults: android.os.Bundle?) {}
                    override fun onEvent(eventType: Int, params: android.os.Bundle?) {}
                })
            }
        } catch (error: Exception) {
            android.util.Log.e("HELUSIC_VOICE", "Could not create speech recognizer", error)
            updateNotification("Could not start speech recognition")
            scheduleListeningRestart(2500L)
        }
    }

    private fun startSpeechRecognition() {
        if (serviceStopping || handlingCommand || recognitionInProgress) return
        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            updateNotification("Speech recognition is unavailable")
            scheduleListeningRestart(5000L)
            return
        }
        if (speechRecognizer == null) createSpeechRecognizer()
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(
                RecognizerIntent.EXTRA_LANGUAGE_MODEL,
                RecognizerIntent.LANGUAGE_MODEL_FREE_FORM
            )
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false)
            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, Locale.getDefault().toLanguageTag())
            putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, packageName)
        }
        try {
            speechRecognizer?.startListening(intent)
        } catch (error: Exception) {
            recognitionInProgress = false
            android.util.Log.e("HELUSIC_VOICE", "startListening failed", error)
            updateNotification("Voice listening restarting…")
            scheduleListeningRestart(1800L)
        }
    }

    private fun scheduleListeningRestart(delayMs: Long) {
        mainHandler.removeCallbacks(restartListeningRunnable)
        if (!serviceStopping && !handlingCommand) {
            mainHandler.postDelayed(restartListeningRunnable, delayMs)
        }
    }

    private fun askHelusic(command: String) {
        handlingCommand = true
        mainHandler.removeCallbacks(restartListeningRunnable)
        try { speechRecognizer?.cancel() } catch (_: Exception) {}
        updateNotification("HELUSIC is thinking…")
        val deviceActionReply = try {
            DeviceCommandRouter.execute(this, command)
        } catch (error: Exception) {
            android.util.Log.e("HELUSIC_VOICE", "Device command failed", error)
            null
        }
        if (deviceActionReply != null) {
            speakAndResume(deviceActionReply)
            return
        }

        networkExecutor.execute {
            val answer = try {
                val url = URL(BuildConfig.HELUSIC_API_BASE_URL.trimEnd('/') + "/api/chat")
                val connection = (url.openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    connectTimeout = 10000
                    readTimeout = 60000
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json")
                    val token = AuthStore.getToken(this@WakeWordService)
                        ?: throw IllegalStateException("Please sign in to HELUSIC AI again.")
                    setRequestProperty("Authorization", "Bearer $token")
                }
                val body = JSONObject()
                    .put("mode", "Voice studio")
                    .put("model", "auto")
                    .put(
                        "messages",
                        JSONArray().put(
                            JSONObject()
                                .put("role", "user")
                                .put("content", command)
                        )
                    )
                connection.outputStream.use {
                    it.write(body.toString().toByteArray(Charsets.UTF_8))
                }
                val statusCode = connection.responseCode
                val stream = if (statusCode in 200..299) {
                    connection.inputStream
                } else {
                    connection.errorStream
                }
                val response = stream.bufferedReader().use { it.readText() }
                val json = JSONObject(response)
                if (statusCode !in 200..299) {
                    throw IllegalStateException(json.optString("error", "AI request failed"))
                }
                json.optString("reply", "I don't have a response yet.")
            } catch (error: Exception) {
                android.util.Log.e("HELUSIC_VOICE", "AI request failed", error)
                "I couldn't reach the HELUSIC AI server. Please check your internet connection."
            }
            mainHandler.post { speakAndResume(answer) }
        }
    }

    private fun speakAndResume(message: String) {
        updateNotification(message.take(100))
        if (ttsReady && textToSpeech != null) {
            val result = textToSpeech?.speak(
                message,
                TextToSpeech.QUEUE_FLUSH,
                null,
                RESPONSE_UTTERANCE
            )
            if (result == TextToSpeech.SUCCESS) return
        }
        mainHandler.postDelayed({ finishResponseAndListenAgain() }, 1800L)
    }

    override fun onInit(status: Int) {
        ttsReady = status == TextToSpeech.SUCCESS
        if (ttsReady) {
            val languageResult = textToSpeech?.setLanguage(Locale.US)
            if (languageResult == TextToSpeech.LANG_MISSING_DATA ||
                languageResult == TextToSpeech.LANG_NOT_SUPPORTED
            ) {
                textToSpeech?.setLanguage(Locale.ENGLISH)
            }
            textToSpeech?.setOnUtteranceProgressListener(
                object : UtteranceProgressListener() {
                    override fun onStart(utteranceId: String?) {}

                    override fun onDone(utteranceId: String?) {
                        if (utteranceId == RESPONSE_UTTERANCE) {
                            mainHandler.post { finishResponseAndListenAgain() }
                        }
                    }

                    @Deprecated("Deprecated in Java")
                    override fun onError(utteranceId: String?) {
                        if (utteranceId == RESPONSE_UTTERANCE) {
                            mainHandler.post { finishResponseAndListenAgain() }
                        }
                    }
                }
            )
        }
    }

    private fun finishResponseAndListenAgain() {
        handlingCommand = false
        updateNotification("Listening continuously • say your next command")
        scheduleListeningRestart(900L)
    }

    private fun updateNotification(message: String) {
        getSystemService(NotificationManager::class.java)
            .notify(NOTIFICATION_ID, buildNotification(message))
    }

    private fun buildNotification(message: String): Notification {
        val openApp = PendingIntent.getActivity(
            this,
            0,
            Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setContentTitle("HELUSIC AI • Background voice")
            .setContentText(message)
            .setContentIntent(openApp)
            .setOngoing(true)
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
            .build()
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "HELUSIC continuous voice",
                NotificationManager.IMPORTANCE_LOW
            )
            getSystemService(NotificationManager::class.java)
                .createNotificationChannel(channel)
        }
    }

    override fun onDestroy() {
        serviceStopping = true
        mainHandler.removeCallbacksAndMessages(null)
        try { speechRecognizer?.cancel() } catch (_: Exception) {}
        try { speechRecognizer?.destroy() } catch (_: Exception) {}
        speechRecognizer = null
        textToSpeech?.stop()
        textToSpeech?.shutdown()
        networkExecutor.shutdownNow()
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    companion object {
        private const val CHANNEL_ID = "helusic_voice_service"
        private const val NOTIFICATION_ID = 7001
        private const val RESPONSE_UTTERANCE = "helusic-response"
    }
}
