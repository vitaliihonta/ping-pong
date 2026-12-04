import org.jetbrains.kotlin.gradle.dsl.JvmTarget
import java.net.URI

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.compose)
}

android {
    namespace = "dev.vhonta.pingpong.mobile"
    compileSdk = 36

    defaultConfig {
        val apiOrigin = providers.gradleProperty("pingPongApiOrigin")
            .orElse("https://ping-pong.vhonta.workers.dev").get()
        val origin = URI(apiOrigin)
        require(origin.scheme == "https" && origin.host != null && origin.rawUserInfo == null &&
            origin.rawPath.isEmpty() && origin.rawQuery == null && origin.rawFragment == null) {
            "pingPongApiOrigin must be an HTTPS origin without a trailing slash."
        }
        buildConfigField("String", "API_ORIGIN", "\"$apiOrigin\"")
        applicationId = "dev.vhonta.pingpong"
        minSdk = 26
        targetSdk = 36
        versionCode = 1
        versionName = "0.1.0"
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

kotlin {
    compilerOptions {
        jvmTarget.set(JvmTarget.JVM_17)
    }
}

dependencies {
    implementation(libs.androidx.activity.compose)
    implementation(platform(libs.androidx.compose.bom))
    implementation(libs.androidx.compose.material3)
    implementation(libs.google.play.services.wearable)
}
