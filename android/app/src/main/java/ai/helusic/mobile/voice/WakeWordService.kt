package ai.helusic.mobile.voice

import ai.helusic.mobile.BuildConfig
import com.openwakeword.OpenWakeWord
import android.media.AudioRecord
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.content.pm.ServiceInfo
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import androidx.core.app.NotificationCompat
import ai.helusic.mobile.MainActivity
import ai.helusic.mobile.accessibility.DeviceCommandRouter
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale
import java.util.concurrent.Executors

class WakeWordService : Service(), TextToSpeech.OnInitListener {
    private val mainHandler = Handler(Looper.getMainLooper())
    private val networkExecutor = Executors.newSingleThreadExecutor()
    private var wakeWordDetector: OpenWakeWord? = null
    private var speechRecognizer: SpeechRecognizer? = null
    private var textToSpeech: TextToSpeech? = null
    private var ttsReady = false
    private var activationAnnouncementPending = false
    private var activationAnnounced = false
    private var handlingCommand = false
    private var startupRecoveryAttempts = 0
    private var startupCheckRunnable: Runnable? = null

    override fun onCreate() {
        super.onCreate()
        createNotificationChannel()
        val notification = buildNotification("Listening for “Hey Jarvis” (temporary test phrase)")
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE)
        } else {
            startForeground(NOTIFICATION_ID, notification)
        }
        textToSpeech = TextToSpeech(this, this)
        startWakeWordEngine()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        return START_STICKY
    }

    private fun startWakeWordEngine() {
        if (wakeWordDetector != null || handlingCommand) return
        try {
            // Temporary built-in phrase for validating the free offline engine.
            // Replace with a trained HELUSIC ONNX model once it is generated.
            wakeWordDetector = OpenWakeWord.Builder(this)
                .setModel(OpenWakeWord.BuiltInModel.HEY_JARVIS)
                .setThreshold(0.35f) // More sensitive; verify false-positive rate on the phone.
                .setDebounceMs(2500L)
                .build()
            wakeWordDetector?.start { score ->
                android.util.Log.i("HELUSIC_WAKE", "Hey Jarvis detected; score=$score")
                mainHandler.post { onWakeWordDetected(score) }
            }
            updateNotification("Starting wake-word engine…")
            android.util.Log.i("HELUSIC_WAKE", "Detector created; waiting for microphone capture")
            monitorWakeWordStartup(System.currentTimeMillis())
            activationAnnouncementPending = true
            announceActivationWhenReady()
        } catch (error: Exception) {
            android.util.Log.e("HELUSIC_WAKE", "Wake-word setup failed", error)
            updateNotification("Wake-word setup error: ${error.message ?: "see Android logs"}")
            stopSelf()
        }
    }

    /**
     * The library's start() returns before its worker has opened the microphone.
     * Its worker can also exit while its private isRunning flag remains true.
     * Inspect the pinned library's worker/AudioRecord state so we never report
     * "Listening" until capture is genuinely active.
     */
    private fun monitorWakeWordStartup(startedAt: Long) {
        startupCheckRunnable?.let { mainHandler.removeCallbacks(it) }
        val check = object : Runnable {
            override fun run() {
                if (handlingCommand || wakeWordDetector == null) return
                val captureState = try {
                    val detector = wakeWordDetector!!
                    val threadField = OpenWakeWord::class.java.getDeclaredField("processingThread").apply { isAccessible = true }
                    val audioField = OpenWakeWord::class.java.getDeclaredField("audioRecord").apply { isAccessible = true }
                    val worker = threadField.get(detector) as? Thread
                    val recorder = audioField.get(detector) as? AudioRecord
                    when {
                        worker?.isAlive != true -> false
                        recorder == null -> null
                        else -> recorder.recordingState == AudioRecord.RECORDSTATE_RECORDING
                    }
                } catch (error: Exception) {
                    android.util.Log.e("HELUSIC_WAKE", "Could not inspect microphone startup", error)
                    null
                }

                when {
                    captureState == true -> {
                        startupRecoveryAttempts = 0
                        android.util.Log.i("HELUSIC_WAKE", "Microphone capture is active; wake-word engine ready")
                        updateNotification("Listening for “Hey Jarvis”")
                    }
                    captureState == false -> recoverWakeWordStartup("Wake-word worker stopped before microphone capture")
                    System.currentTimeMillis() - startedAt >= 30000L ->
                        recoverWakeWordStartup("Microphone did not become ready within 30 seconds")
                    else -> mainHandler.postDelayed(this, 500L)
                }
            }
        }
        startupCheckRunnable = check
        mainHandler.postDelayed(check, 500L)
    }

    private fun recoverWakeWordStartup(reason: String) {
        startupCheckRunnable?.let { mainHandler.removeCallbacks(it) }
        startupCheckRunnable = null
        startupRecoveryAttempts++
        android.util.Log.e("HELUSIC_WAKE", "$reason; recovery attempt $startupRecoveryAttempts")
        updateNotification("Microphone startup failed • recovering ($startupRecoveryAttempts/3)")
        try { wakeWordDetector?.release() } catch (error: Exception) {
            android.util.Log.w("HELUSIC_WAKE", "Detector release during recovery failed", error)
        }
        wakeWordDetector = null
        if (startupRecoveryAttempts > 3) {
            updateNotification("Wake-word engine failed • reopen HELUSIC")
            android.util.Log.e("HELUSIC_WAKE", "Wake-word startup recovery exhausted")
            stopSelf()
            return
        }
        mainHandler.postDelayed({
            if (!handlingCommand) startWakeWordEngine()
        }, 1500L * startupRecoveryAttempts)
    }

    private fun onWakeWordDetected(score: Float) {
        if (handlingCommand) return
        startupCheckRunnable?.let { mainHandler.removeCallbacks(it) }
        startupCheckRunnable = null
        handlingCommand = true
        try { wakeWordDetector?.stop() } catch (_: Exception) {}
        updateNotification("“Hey Jarvis” detected • HELUSIC is here")
        if (ttsReady && textToSpeech != null) {
            val result = textToSpeech?.speak("I’m here. Listening.", TextToSpeech.QUEUE_FLUSH, null, "helusic-wake-ack")
            if (result == TextToSpeech.SUCCESS) return
        }
        beginSpeechRecognition()
    }

    private fun beginSpeechRecognition() {
        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            speakAndResume("Speech recognition is not available on this phone.")
            return
        }
        speechRecognizer = SpeechRecognizer.createSpeechRecognizer(this).also { recognizer ->
            recognizer.setRecognitionListener(object : RecognitionListener {
                override fun onReadyForSpeech(params: android.os.Bundle?) { updateNotification("I’m listening • speak your command now") }
                override fun onBeginningOfSpeech() { updateNotification("Hearing your command…") }
                override fun onRmsChanged(rmsdB: Float) {}
                override fun onBufferReceived(buffer: ByteArray?) {}
                override fun onEndOfSpeech() { updateNotification("Processing your request…") }
                override fun onError(error: Int) {
                    android.util.Log.w("HELUSIC_WAKE", "Speech recognition error=$error")
                    speakAndResume("I couldn’t hear that. Please try again.")
                }
                override fun onResults(results: android.os.Bundle?) {
                    val command = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()
                    if (command.isNullOrBlank()) speakAndResume("I didn't catch your command.")
                    else askHelusic(command)
                }
                override fun onPartialResults(partialResults: android.os.Bundle?) {}
                override fun onEvent(eventType: Int, params: android.os.Bundle?) {}
            })
        }
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false)
            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
        }
        try { speechRecognizer?.startListening(intent) }
        catch (_: Exception) { speakAndResume("Speech recognition could not start.") }
    }

    private fun askHelusic(command: String) {
        val deviceActionReply = DeviceCommandRouter.execute(this, command)
        if (deviceActionReply != null) {
            mainHandler.post { speakAndResume(deviceActionReply) }
            return
        }
        updateNotification("HELUSIC is thinking…")
        networkExecutor.execute {
            val answer = try {
                val url = URL(BuildConfig.HELUSIC_API_BASE_URL.trimEnd('/') + "/api/chat")
                val connection = (url.openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    connectTimeout = 10000
                    readTimeout = 60000
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json")
                }
                val body = JSONObject()
                    .put("mode", "Voice studio")
                    .put("model", "auto")
                    .put("messages", JSONArray().put(JSONObject().put("role", "user").put("content", command)))
                connection.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
                val stream = if (connection.responseCode in 200..299) connection.inputStream else connection.errorStream
                val response = stream.bufferedReader().use { it.readText() }
                val json = JSONObject(response)
                if (connection.responseCode !in 200..299) throw IllegalStateException(json.optString("error", "AI request failed"))
                json.optString("reply", "I don't have a response yet.")
            } catch (error: Exception) {
                "I couldn't reach the HELUSIC AI server. Check your internet or local network connection."
            }
            mainHandler.post { speakAndResume(answer) }
        }
    }

    private fun speakAndResume(text: String) {
        updateNotification(text.take(100))
        if (ttsReady && textToSpeech != null) {
            textToSpeech?.speak(text, TextToSpeech.QUEUE_FLUSH, null, "helusic-response")
        } else {
            resumeWakeWordAfterDelay()
        }
    }

    override fun onInit(status: Int) {
        ttsReady = status == TextToSpeech.SUCCESS
        if (ttsReady) {
            textToSpeech?.language = Locale.getDefault()
            textToSpeech?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                override fun onStart(utteranceId: String?) {}
                override fun onDone(utteranceId: String?) {
                    when (utteranceId) {
                        "helusic-wake-ack" -> mainHandler.post { beginSpeechRecognition() }
                        "helusic-response" -> mainHandler.post { resumeWakeWordAfterDelay() }
                    }
                }
                @Deprecated("Deprecated in Java")
                override fun onError(utteranceId: String?) {
                    when (utteranceId) {
                        "helusic-wake-ack" -> mainHandler.post { beginSpeechRecognition() }
                        "helusic-response" -> mainHandler.post { resumeWakeWordAfterDelay() }
                    }
                }
            })
            announceActivationWhenReady()
        }
    }

    private fun announceActivationWhenReady() {
        if (!activationAnnouncementPending || !ttsReady || activationAnnounced) return
        val spoken = textToSpeech?.speak(
            "HELUSIC activated. I'm listening. How can I help you?",
            TextToSpeech.QUEUE_FLUSH,
            null,
            "helusic-activated"
        )
        if (spoken == TextToSpeech.SUCCESS) {
            activationAnnounced = true
            activationAnnouncementPending = false
        }
    }

    private fun resumeWakeWordAfterDelay() {
        mainHandler.postDelayed({
            try { speechRecognizer?.destroy() } catch (_: Exception) {}
            speechRecognizer = null
            handlingCommand = false
            try {
                wakeWordDetector?.release()
                wakeWordDetector = null
            } catch (_: Exception) {}
            startWakeWordEngine()
        }, 1200)
    }

    private fun updateNotification(message: String) {
        val manager = getSystemService(NotificationManager::class.java)
        manager.notify(NOTIFICATION_ID, buildNotification(message))
    }

    private fun buildNotification(message: String): Notification {
        val openApp = PendingIntent.getActivity(
            this, 0, Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setContentTitle("HELUSIC AI • Voice assistant")
            .setContentText(message)
            .setContentIntent(openApp)
            .setOngoing(true)
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
            .build()
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(CHANNEL_ID, "HELUSIC background voice", NotificationManager.IMPORTANCE_LOW)
            getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
        }
    }

    override fun onDestroy() {
        startupCheckRunnable?.let { mainHandler.removeCallbacks(it) }
        startupCheckRunnable = null
        try { speechRecognizer?.destroy() } catch (_: Exception) {}
        try { wakeWordDetector?.stop(); wakeWordDetector?.release() } catch (_: Exception) {}
        textToSpeech?.stop()
        textToSpeech?.shutdown()
        networkExecutor.shutdownNow()
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    companion object {
        private const val CHANNEL_ID = "helusic_voice_service"
        private const val NOTIFICATION_ID = 7001
    }
}
