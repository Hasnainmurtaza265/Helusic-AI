package ai.helusic.mobile

import ai.helusic.mobile.accessibility.HelusicAccessibilityService
import ai.helusic.mobile.auth.AuthStore
import ai.helusic.mobile.voice.WakeWordService
import android.Manifest
import android.content.ComponentName
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.text.InputType
import android.view.Gravity
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

class MainActivity : ComponentActivity() {
    private val permissionRequest = 410
    private lateinit var root: LinearLayout
    private var showingHome = false
    private var authBusy = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(48, 64, 48, 48)
        }
        setContentView(root)
        validateSavedSession()
    }

    private fun validateSavedSession() {
        val token = AuthStore.getToken(this)
        if (token.isNullOrBlank()) {
            showAuthScreen(false, "Sign in to continue to HELUSIC AI.")
            return
        }
        showMessageScreen("HELUSIC AI", "Restoring your secure session…")
        Thread {
            val result = try {
                val connection = (URL(apiUrl("/api/auth/me")).openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    connectTimeout = 10000
                    readTimeout = 15000
                    setRequestProperty("Authorization", "Bearer $token")
                }
                val code = connection.responseCode
                val stream = if (code in 200..299) connection.inputStream else connection.errorStream
                val json = JSONObject(stream.bufferedReader().use { it.readText() })
                connection.disconnect()
                if (code in 200..299) json.optJSONObject("user") else null
            } catch (_: Exception) {
                null
            }
            runOnUiThread {
                if (result != null) {
                    showHome(result.optString("name", "there"), result.optString("email", ""))
                    requestVoicePermissionsAndStart()
                } else {
                    AuthStore.clear(this)
                    showAuthScreen(false, "Your session expired. Please sign in again.")
                }
            }
        }.start()
    }

    private fun showAuthScreen(signUp: Boolean, notice: String) {
        showingHome = false
        root.removeAllViews()
        val scroll = ScrollView(this)
        val content = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(0, 24, 0, 24)
        }
        val title = TextView(this).apply {
            text = "HELUSIC AI"
            textSize = 30f
            gravity = Gravity.CENTER
        }
        val subtitle = TextView(this).apply {
            text = if (signUp) "Create your account" else "Welcome back"
            textSize = 20f
            gravity = Gravity.CENTER
            setPadding(0, 20, 0, 12)
        }
        val message = TextView(this).apply {
            text = notice
            textSize = 14f
            setPadding(0, 12, 0, 18)
        }
        val nameField = EditText(this).apply {
            hint = "Your name"
            visibility = if (signUp) android.view.View.VISIBLE else android.view.View.GONE
            setSingleLine(true)
        }
        val emailField = EditText(this).apply {
            hint = "Email address"
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS
            setSingleLine(true)
        }
        val passwordField = EditText(this).apply {
            hint = "Password (minimum 8 characters)"
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
            setSingleLine(true)
        }
        lateinit var submit: Button
        submit = Button(this).apply {
            text = if (signUp) "Create account" else "Sign in"
            setOnClickListener {
                val name = nameField.text.toString().trim()
                val email = emailField.text.toString().trim()
                val password = passwordField.text.toString()
                if (signUp && name.length < 2) {
                    message.text = "Please enter your name (at least 2 characters)."
                    return@setOnClickListener
                }
                if (email.isBlank() || !email.contains("@")) {
                    message.text = "Please enter a valid email address."
                    return@setOnClickListener
                }
                if (password.length < 8) {
                    message.text = "Password must be at least 8 characters."
                    return@setOnClickListener
                }
                submitAuth(signUp, name, email, password, submit, message)
            }
        }
        val switch = Button(this).apply {
            text = if (signUp) "Already have an account? Sign in" else "New here? Create an account"
            setOnClickListener { showAuthScreen(!signUp, "") }
        }
        content.addView(title)
        content.addView(subtitle)
        content.addView(message)
        content.addView(nameField)
        content.addView(emailField)
        content.addView(passwordField)
        content.addView(submit)
        content.addView(switch)
        scroll.addView(content)
        root.addView(scroll)
    }

    private fun submitAuth(
        signUp: Boolean,
        name: String,
        email: String,
        password: String,
        submit: Button,
        message: TextView
    ) {
        if (authBusy) return
        authBusy = true
        submit.isEnabled = false
        submit.text = "Please wait…"
        Thread {
            var token: String? = null
            var errorMessage = "Unable to connect. Please try again."
            try {
                val payload = JSONObject()
                    .put("email", email)
                    .put("password", password)
                if (signUp) payload.put("name", name)
                val connection = (URL(apiUrl(if (signUp) "/api/auth/signup" else "/api/auth/login")).openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    connectTimeout = 10000
                    readTimeout = 20000
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json")
                }
                connection.outputStream.use { it.write(payload.toString().toByteArray(Charsets.UTF_8)) }
                val code = connection.responseCode
                val stream = if (code in 200..299) connection.inputStream else connection.errorStream
                val json = JSONObject(stream.bufferedReader().use { it.readText() })
                connection.disconnect()
                token = json.optString("token").takeIf { it.isNotBlank() && it != "null" }
                errorMessage = json.optString("error", errorMessage)
                if (code !in 200..299) token = null
            } catch (error: Exception) {
                errorMessage = error.message ?: errorMessage
            }
            runOnUiThread {
                authBusy = false
                if (token != null) {
                    try {
                        AuthStore.saveToken(this, token!!)
                        showHome(name.ifBlank { email.substringBefore("@") }, email)
                        requestVoicePermissionsAndStart()
                    } catch (error: Exception) {
                        message.text = "Secure session storage failed: ${error.message}"
                        submit.isEnabled = true
                        submit.text = if (signUp) "Create account" else "Sign in"
                    }
                } else {
                    message.text = errorMessage
                    submit.isEnabled = true
                    submit.text = if (signUp) "Create account" else "Sign in"
                }
            }
        }.start()
    }

    private fun showHome(name: String, email: String) {
        showingHome = true
        root.removeAllViews()
        val title = TextView(this).apply {
            text = "HELUSIC AI"
            textSize = 28f
        }
        val status = TextView(this).apply {
            text = "Welcome, $name\n$email\n\nYour account is signed in."
            textSize = 16f
            setPadding(0, 24, 0, 24)
        }
        val accessibility = Button(this).apply {
            text = "Enable device control"
            setOnClickListener {
                startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
                status.text = "Find HELUSIC AI Device Control in Accessibility settings and enable it."
            }
        }
        val start = Button(this).apply {
            text = "Start background listening"
            setOnClickListener { requestVoicePermissionsAndStart() }
        }
        val stop = Button(this).apply {
            text = "Pause listening"
            setOnClickListener {
                stopService(Intent(this@MainActivity, WakeWordService::class.java))
                status.text = "Background listening paused. Tap Start to resume."
            }
        }
        val logout = Button(this).apply {
            text = "Sign out"
            setOnClickListener {
                stopService(Intent(this@MainActivity, WakeWordService::class.java))
                AuthStore.clear(this@MainActivity)
                showAuthScreen(false, "You have been signed out.")
            }
        }
        root.addView(title)
        root.addView(status)
        root.addView(accessibility)
        root.addView(start)
        root.addView(stop)
        root.addView(logout)
        refreshAccessibilityStatus(status)
    }

    private fun refreshAccessibilityStatus(status: TextView) {
        val enabledServices = Settings.Secure.getString(
            contentResolver,
            Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
        ).orEmpty()
        val component = ComponentName(this, HelusicAccessibilityService::class.java).flattenToString()
        val enabled = enabledServices.split(":").any { it.equals(component, ignoreCase = true) }
        status.text = status.text.toString().substringBefore("\n\nDevice control:") +
            "\n\nDevice control: " + if (enabled) "ENABLED ✓" else "NOT ENABLED — tap Enable device control."
    }

    override fun onResume() {
        super.onResume()
        if (showingHome) {
            val status = root.getChildAt(1) as? TextView
            if (status != null) refreshAccessibilityStatus(status)
        }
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
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.READ_CONTACTS) != PackageManager.PERMISSION_GRANTED) {
            ActivityCompat.requestPermissions(this, arrayOf(Manifest.permission.READ_CONTACTS), permissionRequest + 1)
        }
        ContextCompat.startForegroundService(this, Intent(this, WakeWordService::class.java))
        Toast.makeText(this, "HELUSIC AI background listening is active.", Toast.LENGTH_SHORT).show()
    }

    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<String>,
        grantResults: IntArray
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == permissionRequest && grantResults.isNotEmpty() &&
            grantResults.all { it == PackageManager.PERMISSION_GRANTED }) {
            requestVoicePermissionsAndStart()
        } else if (requestCode == permissionRequest) {
            Toast.makeText(this, "Microphone and notification permissions are required.", Toast.LENGTH_LONG).show()
        } else if (requestCode == permissionRequest + 1) {
            if (grantResults.firstOrNull() == PackageManager.PERMISSION_GRANTED) {
                Toast.makeText(this, "Contacts access enabled. HELUSIC can now find people by name.", Toast.LENGTH_LONG).show()
            } else {
                Toast.makeText(this, "Contacts permission is off. You can still use phone numbers.", Toast.LENGTH_LONG).show()
            }
        }
    }

    private fun apiUrl(path: String): String =
        BuildConfig.HELUSIC_API_BASE_URL.trimEnd('/') + path

    private fun showMessageScreen(titleText: String, messageText: String) {
        root.removeAllViews()
        root.addView(TextView(this).apply {
            text = "$titleText\n\n$messageText"
            textSize = 20f
        })
    }
}
