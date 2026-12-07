plugins {
    alias(libs.plugins.android.application) apply false
    // Not used for parcels: it puts the same Kotlin as your NotallyX fork (2.4.20) on the build's classpath;
    // AGP 9 compiles the Kotlin itself with it
    alias(libs.plugins.kotlin.parcelize) apply false
}
