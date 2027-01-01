pluginManagement {
    repositories {
        maven("https://maven.google.com")
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositories {
        maven("https://maven.google.com")
        mavenCentral()
    }
}
rootProject.name = "life-hub-widget"
include(":core")
// O app Android só entra quando o kit do Android (SDK) está disponível.
if (System.getenv("ANDROID_HOME") != null || System.getenv("ANDROID_SDK_ROOT") != null || file("local.properties").exists()) {
    include(":app")
}
