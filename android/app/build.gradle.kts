import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val localProperties = Properties()
val localPropertiesFile = rootProject.file("local.properties")
if (localPropertiesFile.exists()) localPropertiesFile.inputStream().use(localProperties::load)
val picovoiceKey = localProperties.getProperty("PICOVOICE_ACCESS_KEY", "")
val apiBaseUrl = localProperties.getProperty("HELUSIC_API_BASE_URL", "http://10.0.2.2:4000")

android {
    namespace = "ai.helusic.mobile"
    compileSdk = 35

    defaultConfig {
        applicationId = "ai.helusic.mobile"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "0.1.0"
        buildConfigField("String", "PICOVOICE_ACCESS_KEY", "${'"'}${picovoiceKey}${'"'}")
        buildConfigField("String", "HELUSIC_API_BASE_URL", "${'"'}${apiBaseUrl}${'"'}")
    }

    buildFeatures { buildConfig = true }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

dependencies {
    implementation("ai.picovoice:porcupine-android:4.0.2")
    implementation("androidx.activity:activity-ktx:1.10.1")
    implementation("androidx.core:core-ktx:1.15.0")
}
