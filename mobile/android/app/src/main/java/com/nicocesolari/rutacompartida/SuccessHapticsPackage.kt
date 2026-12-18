// Archivo: mobile/android/app/src/main/java/com/nicocesolari/rutacompartida/SuccessHapticsPackage.kt
/**
 * Archivo: mobile/android/app/src/main/java/com/nicocesolari/rutacompartida/SuccessHapticsPackage.kt
 * Responsabilidad: Integra capacidad nativa Android («success haptics package»).
 * Diseño de sistemas: Adapter / Native Module.
 * Principio SOLID: DIP: aislar el servicio Android de los consumidores JS.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
package com.nicocesolari.rutacompartida

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class SuccessHapticsPackage : ReactPackage {
  override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> =
    listOf(SuccessHapticsModule(context))

  override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<*, *>> =
    emptyList()
}
