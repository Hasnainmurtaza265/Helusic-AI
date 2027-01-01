package ai.helusic.mobile.auth

import android.content.Context
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey

object AuthStore {
    private const val PREFS_NAME = "helusic_secure_auth"
    private const val TOKEN_KEY = "access_token"

    private fun preferences(context: Context) =
        EncryptedSharedPreferences.create(
            context,
            PREFS_NAME,
            MasterKey.Builder(context).setKeyScheme(MasterKey.KeyScheme.AES256_GCM).build(),
            EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
            EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
        )

    fun saveToken(context: Context, token: String) {
        preferences(context).edit().putString(TOKEN_KEY, token).apply()
    }

    fun getToken(context: Context): String? =
        preferences(context).getString(TOKEN_KEY, null)

    fun clear(context: Context) {
        preferences(context).edit().clear().apply()
    }
}
