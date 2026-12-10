package africa.outlast.bankalerts

import android.content.Intent
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class BankAlertsModule : Module() {
  private val context
    get() = requireNotNull(appContext.reactContext) { "React context is not ready" }

  override fun definition() = ModuleDefinition {
    Name("BankAlerts")

    /** True when the person has turned on Notification access for Outlast. */
    Function("isEnabled") {
      val flat = Settings.Secure.getString(context.contentResolver, "enabled_notification_listeners") ?: ""
      flat.split(":").any { it.startsWith(context.packageName + "/") }
    }

    /** Opens Android's Notification access screen, where the person switches Outlast on or off. */
    Function("openSettings") {
      val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(intent)
    }

    /** Alerts waiting for review, newest first, as a JSON array string. */
    Function("getPending") {
      AlertStore.all(context)
    }

    Function("remove") { ids: List<String> ->
      AlertStore.remove(context, ids)
    }

    Function("clear") {
      AlertStore.clear(context)
    }
  }
}
