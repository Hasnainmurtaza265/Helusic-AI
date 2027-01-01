package ai.helusic.mobile.accessibility

import android.content.Context
import android.content.Intent
import android.content.ComponentName
import android.provider.Settings
import java.util.Locale

/**
 * Handles explicit on-device commands before unknown requests reach HELUSIC AI.
 * Actions that may send, call, publish, pay, or delete require a spoken confirmation.
 */
object DeviceCommandRouter {
    @Volatile
    private var pendingSensitiveTarget: String? = null

    fun execute(context: Context, rawCommand: String): String? {
        val original = rawCommand.trim()
        val command = original.lowercase(Locale.ROOT)
        val service = HelusicAccessibilityService.activeInstance

        if (command in setOf("cancel", "no", "nope", "don't", "dont", "cancel action")) {
            pendingSensitiveTarget = null
            return "Okay, I cancelled that action."
        }

        val pending = pendingSensitiveTarget
        if (pending != null && command in setOf("yes", "confirm", "confirm action", "do it", "haan", "han", "ji")) {
            pendingSensitiveTarget = null
            if (service == null) return accessibilityRequired()
            return if (service.clickVisibleText(pending)) "Confirmed. Tapped $pending."
            else "I couldn't find $pending on the current screen. Nothing was sent."
        }

        when (command) {
            "go back", "back", "press back", "navigate back" ->
                return if (service?.performGlobalAction(android.accessibilityservice.AccessibilityService.GLOBAL_ACTION_BACK) == true)
                    "Done. Going back." else accessibilityRequired()
            "go home", "home", "open home screen", "show home screen" ->
                return if (service?.performGlobalAction(android.accessibilityservice.AccessibilityService.GLOBAL_ACTION_HOME) == true)
                    "Done. Opening the home screen." else accessibilityRequired()
            "recent apps", "open recent apps", "show recent apps", "switch apps" ->
                return if (service?.performGlobalAction(android.accessibilityservice.AccessibilityService.GLOBAL_ACTION_RECENTS) == true)
                    "Here are your recent apps." else accessibilityRequired()
            "scroll down", "swipe up", "move down" ->
                return if (service?.scroll(true) == true) "Scrolling down." else "I couldn't find a scrollable area in the current app."
            "scroll up", "swipe down", "move up" ->
                return if (service?.scroll(false) == true) "Scrolling up." else "I couldn't find a scrollable area in the current app."
            "open settings", "open phone settings", "go to settings" -> {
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

        val appName = extractArgument(original, listOf("open ", "launch ", "start ", "go to ", " kholo "))
        if (appName != null) {
            val cleanName = appName.removePrefix("the ").trim()
            if (cleanName.isBlank()) return "Tell me which app you want to open."
            return launchInstalledApp(context, cleanName)
        }

        val tapTarget = extractArgument(original, listOf("tap ", "click ", "press ", "select ", "touch "))
        if (tapTarget != null) {
            val target = tapTarget.trim().trimEnd('.', '!', '?')
            if (target.isBlank()) return "Tell me which visible button or text to tap."
            if (service == null) return accessibilityRequired()
            if (isSensitiveTarget(target)) {
                pendingSensitiveTarget = target
                return "I found the action '$target'. It may send, call, publish, pay, or delete something. Say 'yes' to confirm, or 'cancel' to stop."
            }
            return if (service.clickVisibleText(target)) "Tapped $target."
                else "I couldn't find a visible button or text named $target in the current app."
        }

        val textToType = extractArgument(original, listOf("type ", "enter ", "write ", "search for ", "search "))
        if (textToType != null) {
            val value = textToType.trim()
            if (value.isBlank()) return "Tell me what text to enter."
            if (service == null) return accessibilityRequired()
            return if (service.typeIntoFocusedField(value))
                "Entered your text in the available text field."
            else "I couldn't find an editable text field in the current app. Some apps don't expose their fields to Android Accessibility."
        }

        return null
    }

    private fun extractArgument(command: String, prefixes: List<String>): String? {
        val lower = command.lowercase(Locale.ROOT)
        val prefix = prefixes.firstOrNull { lower.startsWith(it) } ?: return null
        return command.substring(prefix.length).trim()
    }

    private fun isSensitiveTarget(target: String): Boolean {
        val value = normalize(target)
        val sensitiveWords = listOf(
            "send", "sendmessage", "call", "voicecall", "videocall", "publish",
            "post", "share", "delete", "remove", "trash", "pay", "purchase",
            "buy", "checkout", "confirmorder", "placeorder"
        )
        return sensitiveWords.any { value == it || value.startsWith(it) || value.contains(it) }
    }

    private fun accessibilityRequired() =
        "Please enable HELUSIC Accessibility in Android Settings first."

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
