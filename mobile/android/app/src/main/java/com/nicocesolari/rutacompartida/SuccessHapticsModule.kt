// Archivo: mobile/android/app/src/main/java/com/nicocesolari/rutacompartida/SuccessHapticsModule.kt
/**
 * Archivo: mobile/android/app/src/main/java/com/nicocesolari/rutacompartida/SuccessHapticsModule.kt
 * Responsabilidad: Integra capacidad nativa Android («success haptics module»).
 * Diseño de sistemas: Adapter / Native Module.
 * Principio SOLID: DIP: aislar el servicio Android de los consumidores JS.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
package com.nicocesolari.rutacompartida

import android.content.Context
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class SuccessHapticsModule(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
  override fun getName() = "SuccessHaptics"

  @ReactMethod
  fun selection(promise: Promise) {
    try {
      val vibrator = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        val manager = reactApplicationContext.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager
        manager.defaultVibrator
      } else {
        @Suppress("DEPRECATION")
        reactApplicationContext.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
      }
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        vibrator.vibrate(VibrationEffect.createOneShot(8, 40))
      } else {
        @Suppress("DEPRECATION")
        vibrator.vibrate(8)
      }
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("E_HAPTIC_SELECTION", "No se pudo activar el feedback de selección.", error)
    }
  }

  @ReactMethod
  fun notificationSuccess(promise: Promise) {
    try {
      val vibrator = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        val manager = reactApplicationContext.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager
        manager.defaultVibrator
      } else {
        @Suppress("DEPRECATION")
        reactApplicationContext.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
      }
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        vibrator.vibrate(VibrationEffect.createOneShot(35, VibrationEffect.DEFAULT_AMPLITUDE))
      } else {
        @Suppress("DEPRECATION")
        vibrator.vibrate(35)
      }
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("E_HAPTIC_SUCCESS", "No se pudo activar el feedback háptico.", error)
    }
  }
}
