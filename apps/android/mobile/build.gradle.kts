import org.jetbrains.kotlin.gradle.dsl.JvmTarget
import java.net.URI
import java.util.Properties

val keystoreProperties = Properties().apply {
    val propsFile = rootProject.file("keystore.properties")
    if (propsFile.exists()) {
        propsFile.inputStream().use { load(it) }
    }
}

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.compose)
}

android {
    namespace = "dev.vhonta.pingpong.mobile"
    compileSdk = 36

    defaultConfig {
        val sessionOrigin = providers.gradleProperty("pingPongApplicationSessionOrigin")
            .orElse("https://ping-pong.vhonta.dev").get()
        if (sessionOrigin.isNotEmpty()) {
            val origin = URI(sessionOrigin)
            require(origin.scheme == "https" && origin.host != null && origin.rawUserInfo == null &&
                origin.rawPath.isEmpty() && origin.rawQuery == null && origin.rawFragment == null) {
                "pingPongApplicationSessionOrigin must be an HTTPS origin without a trailing slash."
            }
        }
        buildConfigField("String", "APPLICATION_SESSION_ORIGIN", "\"$sessionOrigin\"")
        applicationId = "dev.vhonta.pingpong"
        minSdk = 26
        targetSdk = 36
        versionCode = 1
        versionName = "0.1.0"
    }

    sourceSets["main"].java.srcDir("../shared/src/main/kotlin")

    buildFeatures {
        compose = true
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    signingConfigs {
        create("release") {
            keystoreProperties.getProperty("storeFile")?.let { path ->
                storeFile = rootProject.file(path)
            }
            storePassword = keystoreProperties.getProperty("storePassword")
            keyAlias = keystoreProperties.getProperty("keyAlias")
            keyPassword = keystoreProperties.getProperty("keyPassword")
                ?.takeIf { it.isNotEmpty() }
                ?: keystoreProperties.getProperty("storePassword")
        }
    }

    buildTypes {
        release {
            signingConfig = signingConfigs.getByName("release")
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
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
