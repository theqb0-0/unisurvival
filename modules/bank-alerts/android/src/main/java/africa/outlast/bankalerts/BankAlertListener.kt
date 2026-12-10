package africa.outlast.bankalerts

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

/** Android calls this for every notification once access is on. We keep only bank transactions. */
class BankAlertListener : NotificationListenerService() {
  override fun onNotificationPosted(sbn: StatusBarNotification?) {
    val n = sbn ?: return
    if (n.packageName == packageName) return
    try {
      val extras = n.notification?.extras ?: return
      val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString() ?: ""
      val text = (extras.getCharSequence(Notification.EXTRA_BIG_TEXT)
        ?: extras.getCharSequence(Notification.EXTRA_TEXT))?.toString() ?: ""
      if (text.isBlank()) return
      val label = try {
        packageManager.getApplicationLabel(packageManager.getApplicationInfo(n.packageName, 0)).toString()
      } catch (e: Exception) {
        n.packageName
      }
      if (!AlertStore.isCandidate(n.packageName, label, title, text)) return
      AlertStore.add(applicationContext, n.key, n.packageName, label, title, text, n.postTime)
    } catch (e: Exception) {
      // Never crash the listener over one odd notification.
    }
  }
}
