# Life Hub Widget (Android)

App pequeno só para os widgets do Life Hub na tela inicial do celular e do tablet.

- `core/`: regras em Kotlin iguais às do site (Hoje, semana, hábitos e ofensivas com pausa, listas,
  habit tracker, metas, contagens, mandarim) e o acesso à nuvem (Supabase, mesma conta e mesma regra
  de versão do site). `ParityTest` confere com `expected.json`, que o site gera em
  `src/test/widget-parity.test.ts` (`UPDATE_WIDGET=1 npx vitest run src/test/widget-parity.test.ts`).
- `app/`: o app Android (tela de entrar, "O que este widget mostra?", o widget, a Caixa de entrada
  por cima da tela — que abre a página `/entrada` do site — e o "Registrar hoje" do tracker).
  `WidgetTest` (Robolectric) monta cada widget e salva imagens em `app/build/widget-shots`.

## Montar

Precisa do kit do Android (`ANDROID_HOME`) e de Java 17+.

    ROBOLECTRIC_DEPS=<pasta com android-all-instrumented> gradle :core:test :app:testReleaseUnitTest :app:assembleRelease

## Assinatura

Versões novas só instalam por cima da anterior com a mesma chave. Ela fica no cofre (Vault) do
Supabase do Life Hub: `widget_android_keystore` (PKCS12 em base64) e `widget_android_keystore_pass`.
Para montar: recupere as duas, grave a chave num arquivo fora do projeto e crie `signing.properties`
(nunca vai para o GitHub) com `storeFile`, `storePassword`, `keyAlias=lifehub`, `keyPassword`.
Aumente `versionCode` a cada versão nova.
