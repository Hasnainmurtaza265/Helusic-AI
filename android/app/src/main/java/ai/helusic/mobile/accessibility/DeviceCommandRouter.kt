package ai.helusic.mobile.accessibility

import android.content.Context
import android.content.Intent
import android.content.ComponentName
import android.content.pm.PackageManager
import android.provider.Settings
import java.util.Locale

/**
 * Handles safe, deterministic device commands before sending unknown requests
 * to HELUSIC's AI backend. App launching is resolved from installed launcher
 * activities instead of a hardcoded package list.
 */
object DeviceCommandRouter {

    fun execute(context: Context, rawCommand: String): String? {
        val command = rawCommand.trim().lowercase(Locale.ROOT)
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
            val appName = command.removePrefix("open ").trim()
                .removePrefix("the ").trim()
            if (appName.isBlank()) return "Tell me which app you want to open."

            return launchInstalledApp(context, appName)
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

    private fun launchInstalledApp(context: Context, requestedName: String): String {
        val packageManager = context.packageManager
        val launcherIntent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)

        val launchableApps = packageManager.queryIntentActivities(launcherIntent, 0)
        val normalizedRequest = normalize(requestedName)

        val candidates = launchableApps.mapNotNull { resolveInfo ->
            val activity = resolveInfo.activityInfo ?: return@mapNotNull null
            val label = resolveInfo.loadLabel(packageManager)?.toString()?.trim().orEmpty()
            if (label.isBlank()) return@mapNotNull null
            Triple(label, activity.packageName, activity.name)
        }

        val match = candidates.firstOrNull { normalize(it.first) == normalizedRequest }
            ?: candidates.firstOrNull { normalize(it.first).startsWith(normalizedRequest) }
            ?: candidates.firstOrNull { normalize(it.first).contains(normalizedRequest) }

        if (match != null) {
            val launchIntent = Intent(Intent.ACTION_MAIN)
                .addCategory(Intent.CATEGORY_LAUNCHER)
                .setComponent(ComponentName(match.second, match.third))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)

            return try {
                context.startActivity(launchIntent)
                "Opening ${match.first}."
            } catch (_: Exception) {
                "I found ${match.first}, but Android couldn't launch it."
            }
        }

        // Fallback for calculator apps that expose the calculator category
        // but do not publish a normal launcher label.
        if (normalizedRequest == "calculator" || normalizedRequest == "calc") {
            val calculatorIntent = Intent(Intent.ACTION_MAIN)
                .addCategory(Intent.CATEGORY_APP_CALCULATOR)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            return try {
                context.startActivity(calculatorIntent)
                "Opening Calculator."
            } catch (_: Exception) {
                "I couldn't find a launchable Calculator app installed on this phone."
            }
        }

        return "I couldn't find an installed app named $requestedName with a launch icon."
    }

    private fun normalize(value: String): String =
        value.lowercase(Locale.ROOT).filter { it.isLetterOrDigit() }
}
