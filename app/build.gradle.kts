plugins {
    alias(libs.plugins.android.application)
}

android {
    namespace = "com.abdulrahman.journal"
    compileSdk = libs.versions.compileSdk.get().toInt()

    defaultConfig {
        applicationId = "com.abdulrahman.journal"
        minSdk = libs.versions.minSdk.get().toInt()
        targetSdk = libs.versions.targetSdk.get().toInt()
        versionCode = 11000
        versionName = "1.10.0"
    }

    // Every build (Android Studio's, or GitHub's) is signed with this project's own key, journal.keystore, so a new
    // one always installs over the last: no uninstalling, which would delete the journal kept on the phone.
    signingConfigs {
        create("journal") {
            storeFile = rootProject.file("journal.keystore")
            storePassword = "journalapp"
            keyAlias = "journal"
            keyPassword = "journalapp"
        }
    }

    buildTypes {
        debug {
            signingConfig = signingConfigs.getByName("journal")
        }
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("journal")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}
