import java.util.Properties

plugins {
    id("com.android.application")
    kotlin("android")
}

// Assinatura: um arquivo local (nunca vai para o GitHub). Sem ele, o app sai com a assinatura de teste.
val signing = Properties().apply {
    val f = rootProject.file("signing.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}

android {
    namespace = "app.lifehub.widget"
    compileSdk = 34

    defaultConfig {
        applicationId = "app.lifehub.widget"
        minSdk = 26
        targetSdk = 34
        versionCode = 6
        versionName = "2.3"
    }

    signingConfigs {
        if (signing.getProperty("storeFile") != null) {
            create("lifehub") {
                storeFile = file(signing.getProperty("storeFile"))
                storePassword = signing.getProperty("storePassword")
                keyAlias = signing.getProperty("keyAlias")
                keyPassword = signing.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.findByName("lifehub") ?: signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }

    testOptions {
        unitTests.isIncludeAndroidResources = true
        unitTests.all {
            // Android de teste baixado antes (o Robolectric não baixa sozinho por trás do proxy).
            System.getenv("ROBOLECTRIC_DEPS")?.let { dir ->
                it.systemProperty("robolectric.offline", "true")
                it.systemProperty("robolectric.dependency.dir", dir)
            }
        }
    }
}

dependencies {
    implementation(project(":core"))
    // Seletor de contas do Google do próprio Android (entrar com o Google sem sair do app).
    implementation("androidx.credentials:credentials:1.3.0")
    implementation("androidx.credentials:credentials-play-services-auth:1.3.0")
    implementation("com.google.android.libraries.identity.googleid:googleid:1.1.1")
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.robolectric:robolectric:4.13")
    testImplementation("androidx.test:core:1.6.1")
}
