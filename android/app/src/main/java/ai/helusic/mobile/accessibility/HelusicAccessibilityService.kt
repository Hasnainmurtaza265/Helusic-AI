package ai.helusic.mobile.accessibility

import android.accessibilityservice.AccessibilityService
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import android.os.Bundle
import android.os.Handler
import android.os.Looper

/**
 * User-enabled accessibility bridge for explicit, on-device HELUSIC commands.
 * The service does not monitor or upload screen content.
 */
class HelusicAccessibilityService : AccessibilityService() {
    override fun onAccessibilityEvent(event: AccessibilityEvent?) = Unit
    override fun onInterrupt() = Unit

    fun clickVisibleText(target: String): Boolean {
        val root = rootInActiveWindow ?: return false
        val node = findNode(root) { candidate ->
            candidate.text?.toString()?.contains(target, ignoreCase = true) == true ||
                candidate.contentDescription?.toString()?.contains(target, ignoreCase = true) == true
        } ?: return false
        return clickNode(node)
    }

    fun searchWhatsApp(query: String): Boolean {
        // WhatsApp keeps the search input hidden until its Search control is tapped.
        val openedSearch = clickVisibleText("Search")
        if (!openedSearch) return false
        Handler(Looper.getMainLooper()).postDelayed({
            typeIntoFocusedField(query)
        }, 500)
        return true
    }

    fun typeIntoFocusedField(value: String): Boolean {
        val root = rootInActiveWindow ?: return false

        // Prefer the field the user/app has already focused.
        val focused = root.findFocus(AccessibilityNodeInfo.FOCUS_INPUT)
            ?.takeIf { it.isEditable && it.isEnabled }

        // If nothing is focused, locate a visible editable field (for example,
        // WhatsApp's message box or search box), then focus/click it first.
        val field = focused ?: findNode(root) {
            it.isEditable && it.isEnabled && it.isVisibleToUser
        } ?: return false

        if (focused == null) {
            val focusedSuccessfully = field.performAction(AccessibilityNodeInfo.ACTION_FOCUS)
            if (!focusedSuccessfully) {
                field.performAction(AccessibilityNodeInfo.ACTION_CLICK)
            }
        }

        val args = Bundle().apply {
            putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, value)
        }
        return field.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args)
    }

    fun scroll(forward: Boolean): Boolean {
        val root = rootInActiveWindow ?: return false
        val direction = if (forward) AccessibilityNodeInfo.ACTION_SCROLL_FORWARD
            else AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD
        val scrollable = findNode(root) { it.isScrollable } ?: return false
        return scrollable.performAction(direction)
    }

    private fun findNode(
        node: AccessibilityNodeInfo,
        predicate: (AccessibilityNodeInfo) -> Boolean
    ): AccessibilityNodeInfo? {
        if (predicate(node)) return node
        for (index in 0 until node.childCount) {
            val child = node.getChild(index) ?: continue
            val match = findNode(child, predicate)
            if (match != null) return match
        }
        return null
    }

    private fun clickNode(node: AccessibilityNodeInfo): Boolean {
        if (node.isClickable) return node.performAction(AccessibilityNodeInfo.ACTION_CLICK)
        val parent = node.parent ?: return false
        return clickNode(parent)
    }

    companion object {
        @Volatile
        var activeInstance: HelusicAccessibilityService? = null
            private set
    }

    override fun onServiceConnected() {
        super.onServiceConnected()
        activeInstance = this
    }

    override fun onDestroy() {
        if (activeInstance === this) activeInstance = null
        super.onDestroy()
    }
}
