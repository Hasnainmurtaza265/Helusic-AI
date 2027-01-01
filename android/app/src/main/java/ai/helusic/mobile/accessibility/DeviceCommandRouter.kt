package ai.helusic.mobile.accessibility

import android.content.Context
import android.content.Intent
import android.content.ComponentName
import android.net.Uri
import android.provider.Settings
import android.provider.ContactsContract
import android.content.pm.PackageManager
import androidx.core.content.ContextCompat
import java.util.Locale

/**
 * Handles explicit on-device commands before unknown requests reach HELUSIC AI.
 * External communication is handed to the relevant app and always requires confirmation.
 */
object DeviceCommandRouter {
    @Volatile private var pendingSensitiveTarget: String? = null
    @Volatile private var pendingCommunication: PendingCommunication? = null

    private data class PendingCommunication(
        val kind: String,
        val number: String,
        val message: String = ""
    )

    fun execute(context: Context, rawCommand: String): String? {
        val original = rawCommand.trim()
        val command = original.lowercase(Locale.ROOT)
        val service = HelusicAccessibilityService.activeInstance

        if (command in setOf("cancel", "no", "nope", "don't", "dont", "cancel action", "cancel it")) {
            pendingSensitiveTarget = null
            pendingCommunication = null
            return "Okay, I cancelled that action."
        }

        val pending = pendingCommunication
        if (pending != null && command in setOf("yes", "confirm", "confirm action", "do it", "haan", "han", "ji")) {
            pendingCommunication = null
            return launchCommunication(context, pending)
        }

        val pendingTarget = pendingSensitiveTarget
        if (pendingTarget != null && command in setOf("yes", "confirm", "confirm action", "do it", "haan", "han", "ji")) {
            pendingSensitiveTarget = null
            if (service == null) return accessibilityRequired()
            return if (service.clickVisibleText(pendingTarget)) "Confirmed. Tapped $pendingTarget."
            else "I couldn't find $pendingTarget on the current screen. Nothing was sent."
        }

        // WhatsApp voice-call requests by saved contact name. Open the chat; user places the call.
        // Speech recognition may slightly misspell "WhatsApp" (e.g. "whatsaopp").
        val commandForMatching = original
            .replace(Regex("""(?i)whats\s*app|whatsaopp|whatsaap|watsapp|whatsap"""), "WhatsApp")
            .replace(Regex("""\s+"""), " ")
            .trim()
        val whatsappCallName =
            Regex("""(?i)^(.+?)\s+ko\s+whatsapp\s+(?:par|pe|pr)\s+(?:voice\s+)?call\s+(?:karo|kro|kar\s+do)?$""")
                .find(commandForMatching)?.groupValues?.get(1)?.trim()
            ?: Regex("""(?i)^whatsapp\s+(?:par|pe|pr)\s+(.+?)\s+ko\s+(?:voice\s+)?call\s+(?:karo|kro|kar\s+do)?$""")
                .find(commandForMatching)?.groupValues?.get(1)?.trim()

        if (!whatsappCallName.isNullOrBlank()) {
            if (ContextCompat.checkSelfPermission(context, android.Manifest.permission.READ_CONTACTS) != PackageManager.PERMISSION_GRANTED)
                return "Please allow HELUSIC AI Contacts permission in Android Settings, then try again."
            val resolved = findContactNumbers(context, whatsappCallName)
            if (resolved.isEmpty()) return "I couldn't find a phone contact matching $whatsappCallName. Check the saved contact name or say the phone number."
            if (resolved.size > 1) return "I found multiple contacts matching $whatsappCallName. Please say the person's full saved name so I don't open the wrong chat."
            val (name, number) = resolved.first()
            pendingCommunication = PendingCommunication("whatsapp_call", number)
            return "I found $name. Say yes to open the WhatsApp chat. Then you can tap the voice-call button yourself, or say cancel."
        }

        // Contact-name calling and WhatsApp messaging.
        val contactCallName = Regex("""(?i)^(.+?)\s+ko\s+(?:phone\s+)?call\s+(?:karo|kar\s+do)?$""")
            .find(original)?.groupValues?.get(1)?.trim()
            ?: Regex("""(?i)^(?:call|phone\s+call\s+to)\s+(.+)$""")
                .find(original)?.groupValues?.get(1)?.trim()

        val contactMessage = Regex(
            """(?i)^(.+?)\s+ko\s+(?:whatsapp\s+)?(?:message|msg)\s*(?:bhejo|bhej\s+do|karo|kar\s+do|send\s+karo|send)?\s*[:,-]?\s*(.+)$"""
        ).find(original)

        if (contactCallName != null && contactCallName.isNotBlank()) {
            if (ContextCompat.checkSelfPermission(context, android.Manifest.permission.READ_CONTACTS) != PackageManager.PERMISSION_GRANTED)
                return "Please allow HELUSIC AI Contacts permission in Android Settings, then try again."
            val resolved = findContactNumbers(context, contactCallName)
            if (resolved.isEmpty()) return "I couldn't find a phone contact matching $contactCallName. Check the contact name or say the phone number."
            if (resolved.size > 1) return "I found multiple contacts matching $contactCallName. Please say the person's full saved name or use their phone number so I don't call the wrong person."
            val (name, number) = resolved.first()
            pendingCommunication = PendingCommunication("call", number)
            return "I found $name. I can open the phone dialer for $number. Say yes to continue, or cancel."
        }

        if (contactMessage != null) {
            if (ContextCompat.checkSelfPermission(context, android.Manifest.permission.READ_CONTACTS) != PackageManager.PERMISSION_GRANTED)
                return "Please allow HELUSIC AI Contacts permission in Android Settings, then try again."
            val name = contactMessage.groupValues[1].trim()
            val message = contactMessage.groupValues[2].trim()
            if (message.isBlank()) return "Tell me what message to send to $name."
            val resolved = findContactNumbers(context, name)
            if (resolved.isEmpty()) return "I couldn't find a phone contact matching $name. Check the saved name or say the phone number."
            if (resolved.size > 1) return "I found multiple contacts matching $name. Please say the person's full saved name or use their phone number so I don't message the wrong person."
            val (matchedName, number) = resolved.first()
            pendingCommunication = PendingCommunication("whatsapp", number, message)
            return "I found $matchedName. WhatsApp message: $message. Say yes to open the chat; you will review it and tap Send yourself, or say cancel."
        }

        // Explicit phone-number call command.
        val callNumber = extractNumberCommand(original, listOf("call ", "phone call to ", "dial "))
        if (callNumber != null) {
            val number = cleanPhoneNumber(callNumber)
            if (number.length < 7) return "Please say a valid phone number, including its country code if needed."
            pendingCommunication = PendingCommunication("call", number)
            return "I can open the phone dialer for $number. Say yes to continue, or cancel."
        }

        // WhatsApp message by phone number.
        val whatsappMatch = Regex(
            """(?i)^(?:send\s+)?(?:a\s+)?whatsapp\s+message\s+to\s+([+0-9][0-9\s()-]{6,})\s+(?:saying|that\s+says|message)\s+(.+)$"""
        ).find(original)
        if (whatsappMatch != null) {
            val number = cleanPhoneNumber(whatsappMatch.groupValues[1])
            val message = whatsappMatch.groupValues[2].trim()
            if (number.length < 7 || message.isBlank()) return "Please provide a valid phone number and the message text."
            pendingCommunication = PendingCommunication("whatsapp", number, message)
            return "I can open WhatsApp with this message ready for $number: $message. You will review it and tap Send yourself. Say yes to continue, or cancel."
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

        // Close/exit the current app. Android does not allow ordinary apps to force-stop
        // another app, so this safely returns the user to the Home screen.
        val closeCommand = command in setOf(
            "close", "close app", "close this app", "exit", "exit app",
            "close the app", "band karo", "app band karo", "is app ko band karo"
        ) || Regex("""(?i)^(?:close|exit|quit)\s+(?:the\s+)?(?:.+?)(?:\s+app)?$""").matches(command) ||
            Regex("""(?i)^(?:.+?)(?:\s+ko)?\s+(?:band\s+karo|band\s+kro|close\s+karo|close\s+kro)$""").matches(command) ||
            Regex("""(?i)^app\s+(?:close|band)\s+(?:karo|kro)$""").matches(command)
        if (closeCommand) {
            if (service == null) return accessibilityRequired()
            return if (service.performGlobalAction(android.accessibilityservice.AccessibilityService.GLOBAL_ACTION_HOME))
                "Closing the current app and returning to the Home screen."
            else "I couldn't leave the current app. Please try again."
        }

        val appName = extractArgument(original, listOf("open ", "launch ", "start ", "go to ", " kholo "))
        if (appName != null) {
            val cleanName = appName.removePrefix("the ").trim()
            if (cleanName.isBlank()) return "Tell me which app you want to open."
            return launchInstalledApp(context, cleanName)
        }

        // Search a contact/chat in WhatsApp: open the Search control first, then type.
        val whatsappSearchQuery =
            Regex("""(?i)^(?:whatsapp\s+(?:par|pe|pr)\s+)?(.+?)\s+(?:search|find)\s+(?:karo|kro|kar\s+do)?$""")
                .find(commandForMatching)?.groupValues?.get(1)?.trim()
        if (!whatsappSearchQuery.isNullOrBlank()) {
            if (service == null) return accessibilityRequired()
            return if (service.searchWhatsApp(whatsappSearchQuery))
                "Opening WhatsApp search and looking for $whatsappSearchQuery."
            else "I couldn't find WhatsApp's Search button on the current screen. Please open WhatsApp's Chats screen and try again."
        }

        val tapTarget = extractArgument(original, listOf("tap ", "click ", "press ", "select ", "touch "))
        if (tapTarget != null) {
            val target = tapTarget.trim().trimEnd('.', '!', '?')
            if (target.isBlank()) return "Tell me which visible button or text to tap."
            if (service == null) return accessibilityRequired()
            if (isSensitiveTarget(target)) {
                pendingSensitiveTarget = target
                return "This action may send, call, publish, pay, or delete something. Say yes to confirm, or cancel to stop."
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


    private fun findContactNumbers(context: Context, spokenName: String): List<Pair<String, String>> {
        if (ContextCompat.checkSelfPermission(context, android.Manifest.permission.READ_CONTACTS)
            != PackageManager.PERMISSION_GRANTED) return emptyList()
        val wanted = normalize(spokenName)
        if (wanted.isBlank()) return emptyList()
        val matches = linkedMapOf<String, Pair<String, String>>()
        val projection = arrayOf(
            ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME,
            ContactsContract.CommonDataKinds.Phone.NUMBER
        )
        try {
            context.contentResolver.query(
                ContactsContract.CommonDataKinds.Phone.CONTENT_URI,
                projection, null, null,
                ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME + " COLLATE NOCASE ASC"
            )?.use { cursor ->
                val nameIndex = cursor.getColumnIndex(ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME)
                val numberIndex = cursor.getColumnIndex(ContactsContract.CommonDataKinds.Phone.NUMBER)
                while (cursor.moveToNext()) {
                    val name = cursor.getString(nameIndex)?.trim().orEmpty()
                    val number = cleanPhoneNumber(cursor.getString(numberIndex).orEmpty())
                    val normalizedName = normalize(name)
                    if (number.length >= 7 && (normalizedName == wanted ||
                        normalizedName.startsWith(wanted) || normalizedName.contains(wanted))) {
                        matches[number] = name to number
                    }
                }
            }
        } catch (_: SecurityException) {
            return emptyList()
        } catch (_: Exception) {
            return emptyList()
        }
        return matches.values.toList()
    }

    private fun launchCommunication(context: Context, action: PendingCommunication): String {
        return try {
            when (action.kind) {
                "call" -> {
                    val intent = Intent(Intent.ACTION_DIAL, Uri.parse("tel:${Uri.encode(action.number)}"))
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    context.startActivity(intent)
                    "Opening the phone dialer for ${action.number}. Review the number and press Call yourself."
                }
                "whatsapp" -> {
                    val digits = action.number.filter { it.isDigit() }
                    val international = if (digits.startsWith("00")) digits.drop(2) else digits
                    val uri = Uri.parse("https://wa.me/$international?text=${Uri.encode(action.message)}")
                    val intent = Intent(Intent.ACTION_VIEW, uri).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    context.startActivity(intent)
                    "Opening WhatsApp with your message ready. Check the recipient and message, then tap Send yourself."
                }
                "whatsapp_call" -> {
                    val digits = action.number.filter { it.isDigit() }
                    val international = if (digits.startsWith("00")) digits.drop(2) else digits
                    val uri = Uri.parse("https://wa.me/$international")
                    val intent = Intent(Intent.ACTION_VIEW, uri)
                        .setPackage("com.whatsapp")
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    context.startActivity(intent)
                    "Opening the WhatsApp chat. Check the contact, then tap the voice-call button yourself."
                }
                else -> "That communication action is not supported."
            }
        } catch (_: Exception) {
            "I couldn't open the required app. Please check that it is installed."
        }
    }

    private fun extractNumberCommand(command: String, prefixes: List<String>): String? {
        val lower = command.lowercase(Locale.ROOT)
        val prefix = prefixes.firstOrNull { lower.startsWith(it) } ?: return null
        return command.substring(prefix.length).trim()
    }

    private fun cleanPhoneNumber(value: String): String =
        value.trim().filterIndexed { index, char -> char.isDigit() || (char == '+' && index == 0) }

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

        if (normalizedRequest in setOf("whatsapp", "whats app")) {
            val whatsappIntent = packageManager.getLaunchIntentForPackage("com.whatsapp")
                ?: packageManager.getLaunchIntentForPackage("com.whatsapp.w4b")
            if (whatsappIntent != null) {
                return try {
                    context.startActivity(whatsappIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                    "Opening WhatsApp."
                } catch (_: Exception) {
                    "I found WhatsApp, but Android couldn't launch it."
                }
            }
            return "I couldn't find WhatsApp installed on this phone. Please check that the official WhatsApp app is installed."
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
