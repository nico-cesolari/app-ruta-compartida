// Archivo: mobile/android/app/src/main/java/com/nicocesolari/rutacompartida/MainApplication.kt
/**
 * Archivo: mobile/android/app/src/main/java/com/nicocesolari/rutacompartida/MainApplication.kt
 * Responsabilidad: Integra capacidad nativa Android («main application»).
 * Diseño de sistemas: Adapter / Native Module.
 * Principio SOLID: DIP: desacoplar interfaz JS del detalle Android.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
package com.nicocesolari.rutacompartida

import android.app.Application
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost

class MainApplication : Application(), ReactApplication {

  override val reactHost: ReactHost by lazy {
    getDefaultReactHost(
      context = applicationContext,
      packageList =
        PackageList(this).packages.apply {
          // Packages that cannot be autolinked yet can be added manually here, for example:
          // add(MyReactNativePackage())
          add(SuccessHapticsPackage())
        },
    )
  }

  override fun onCreate() {
    super.onCreate()
    loadReactNative(this)
  }
}
