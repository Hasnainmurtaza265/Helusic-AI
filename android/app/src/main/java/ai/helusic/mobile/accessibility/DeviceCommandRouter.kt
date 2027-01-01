package ai.helusic.mobile.accessibility

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.provider.Settings

/**
 * Small, deterministic first-stage command router. Unknown commands are left
 * for HELUSIC's existing AI backend. Destructive or message-sending actions
 * are deliberately not automated.
 */
object DeviceCommandRouter {
    private val appPackages = mapOf(
        "youtube" to "com.google.android.youtube",
        "whatsapp" to "com.whatsapp",
        "chrome" to "com.android.chrome",
        "google chrome" to "com.android.chrome",
        "gmail" to "com.google.android.gm",
        "maps" to "com.google.android.apps.maps",
        "google maps" to "com.google.android.apps.maps",
        "instagram" to "com.instagram.android",
        "facebook" to "com.facebook.katana",
        "spotify" to "com.spotify.music",
        "play store" to "com.android.vending",
        "google photos" to "com.google.android.apps.photos"
    )

    fun execute(context: Context, rawCommand: String): String? {
        val command = rawCommand.trim().lowercase()
        val service = HelusicAccessibilityService.activeInstance

        when (command) {
            "go back", "back", "press back" ->
                return if (service?.performGlobalAction(android.accessibilityservice.AccessibilityService.GLOBAL_ACTION_BACK) == true)
                    "Done. Going back." else "Please enable HELUSIC Accessibility in Android Settings first."
            "go home", "home", "open home screen" ->
                return if (service?.performGlobalAction(android.accessibilityservice.AccessibilityService.GLOBAL_ACTION_HOME) == true)
                    "Done. Opening the home screen." else "Please enable HELUSIC Accessibility in Android Settings first."
            "recent apps", "open recent apps", "show recent apps" ->
                return if (service?.performGlobalAction(android.accessibilityservice.AccessibilityService.GLOBAL_ACTION_RECENTS) == true)
                    "Here are your recent apps." else "Please enable HELUSIC Accessibility in Android Settings first."
            "scroll down", "swipe up" ->
                return if (service?.scroll(true) == true) "Scrolling down." else "I couldn't find a scrollable area. Open an app first."
            "scroll up", "swipe down" ->
                return if (service?.scroll(false) == true) "Scrolling up." else "I couldn't find a scrollable area. Open an app first."
            "open settings", "open phone settings" -> {
                context.startActivity(Intent(Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                return "Opening Android Settings."
            }
            "open wifi settings", "open wi-fi settings" -> {
                context.startActivity(Intent(Settings.ACTION_WIFI_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                return "Opening Wi-Fi settings."
            }
            "open bluetooth settings" -> {
                context.startActivity(Intent(Settings.ACTION_BLUETOOTH_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                return "Opening Bluetooth settings."
            }
        }

        if (command.startsWith("open ")) {
            val appName = command.removePrefix("open ").trim().removePrefix("the ").trim()

            if (appName == "calculator" || appName == "calc") {
                val calculatorIntent = Intent(Intent.ACTION_MAIN)
                    .addCategory(Intent.CATEGORY_APP_CALCULATOR)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                return try {
                    context.startActivity(calculatorIntent)
                    "Opening Calculator."
                } catch (_: ActivityNotFoundException) {
                    "I couldn't find a Calculator app installed on this phone."
                }
            }

            val packageName = appPackages[appName]
            if (packageName != null) {
                val launch = context.packageManager.getLaunchIntentForPackage(packageName)
                if (launch != null) {
                    context.startActivity(launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                    return "Opening $appName."
                }
                return "$appName is not installed on this phone."
            }
        }

        if (command.startsWith("tap ")) {
            val target = rawCommand.trim().substringAfter(" ", "").trim()
            if (target.isBlank()) return "Tell me which visible button or text to tap."
            if (service == null) return "Please enable HELUSIC Accessibility in Android Settings first."
            return if (service.clickVisibleText(target)) "Tapped $target."
                else "I couldn't find a visible button or text named $target."
        }

        if (command.startsWith("type ")) {
            val value = rawCommand.trim().substringAfter(" ", "").trim()
            if (value.isBlank()) return "Tell me what text to type."
            if (service == null) return "Please enable HELUSIC Accessibility in Android Settings first."
            return if (service.typeIntoFocusedField(value)) "Typed your text."
                else "I couldn't find a focused text field. Tap a text box first."
        }

        return null
    }
}
