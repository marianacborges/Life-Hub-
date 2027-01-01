plugins {
    // O plugin do Android fica só em app/build.gradle.kts: assim a parte de regras (core)
    // compila e testa mesmo sem o kit do Android.
    kotlin("jvm") version "2.0.21" apply false
    kotlin("android") version "2.0.21" apply false
    id("com.android.application") version "8.5.2" apply false
}
