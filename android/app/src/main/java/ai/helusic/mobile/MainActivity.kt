package ai.helusic.mobile

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.content.ComponentName
import ai.helusic.mobile.accessibility.HelusicAccessibilityService
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import ai.helusic.mobile.voice.WakeWordService

class MainActivity : ComponentActivity() {
    private val permissionRequest = 410
    private lateinit var status: TextView

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val layout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(48, 72, 48, 48)
        }
        status = TextView(this).apply {
            text = "HELUSIC AI • Voice Assistant\n\nBackground wake-word mode is ready to configure."
            textSize = 20f
        }
        val accessibility = Button(this).apply {
            text = "Enable device control"
            setOnClickListener {
                startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
                status.text = "Find HELUSIC AI Device Control in Accessibility settings and enable it."
            }
        }
        val start = Button(this).apply {
            text = "Enable Hey Helusic"
            setOnClickListener { requestVoicePermissionsAndStart() }
        }
        val stop = Button(this).apply {
            text = "Pause listening"
            setOnClickListener {
                stopService(Intent(this@MainActivity, WakeWordService::class.java))
                status.text = "Listening paused. Tap Enable to resume."
            }
        }
        layout.addView(status)
        layout.addView(accessibility)
        layout.addView(start)
        layout.addView(stop)
        setContentView(layout)
        refreshAccessibilityStatus()
    }

    override fun onResume() {
        super.onResume()
        if (::status.isInitialized) refreshAccessibilityStatus()
    }

    private fun refreshAccessibilityStatus() {
        val enabledServices = android.provider.Settings.Secure.getString(
            contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
        ).orEmpty()
        val component = ComponentName(this, HelusicAccessibilityService::class.java).flattenToString()
        val enabled = enabledServices.split(\":\").any { it.equals(component, ignoreCase = true) }
        status.text = "HELUSIC AI • Voice & Device Assistant\\n\\nDevice control: " +
            if (enabled) "ENABLED ✓\\nTry: open YouTube, go home, tap Search, type hello."
            else "NOT ENABLED\\nTap Enable device control and switch on HELUSIC AI."
    }

    private fun requestVoicePermissionsAndStart() {
        val permissions = mutableListOf(Manifest.permission.RECORD_AUDIO)
        if (Build.VERSION.SDK_INT >= 33) permissions.add(Manifest.permission.POST_NOTIFICATIONS)
        val missing = permissions.filter {
            ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED
        }
        if (missing.isNotEmpty()) {
            ActivityCompat.requestPermissions(this, missing.toTypedArray(), permissionRequest)
            return
        }
        if (BuildConfig.PICOVOICE_ACCESS_KEY.isBlank()) {
            Toast.makeText(this, "Add PICOVOICE_ACCESS_KEY in android/local.properties first.", Toast.LENGTH_LONG).show()
            return
        }
        ContextCompat.startForegroundService(this, Intent(this, WakeWordService::class.java))
        status.text = "HELUSIC AI is listening for its wake word. Keep the notification visible."
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == permissionRequest && grantResults.isNotEmpty() && grantResults.all { it == PackageManager.PERMISSION_GRANTED }) {
            requestVoicePermissionsAndStart()
        } else if (requestCode == permissionRequest) {
            Toast.makeText(this, "Microphone and notification permissions are required.", Toast.LENGTH_LONG).show()
        }
    }
}
