// Archivo: mobile/android/app/src/main/java/com/nicocesolari/rutacompartida/MainActivity.kt
/**
 * Archivo: mobile/android/app/src/main/java/com/nicocesolari/rutacompartida/MainActivity.kt
 * Responsabilidad: Integra capacidad nativa Android («main activity»).
 * Diseño de sistemas: Adapter / Native Module.
 * Principio SOLID: DIP: desacoplar interfaz JS del detalle Android.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
package com.nicocesolari.rutacompartida

import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate

class MainActivity : ReactActivity() {

  /**
   * Returns the name of the main component registered from JavaScript. This is used to schedule
   * rendering of the component.
   */
  override fun getMainComponentName(): String = "main"

  /**
   * Returns the instance of the [ReactActivityDelegate]. We use [DefaultReactActivityDelegate]
   * which allows you to enable New Architecture with a single boolean flags [fabricEnabled]
   */
  override fun createReactActivityDelegate(): ReactActivityDelegate =
      DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled)
}
