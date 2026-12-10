package africa.outlast.bankalerts

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/**
 * Keeps bank alerts on the phone until the person reviews them in Outlast.
 * Only alerts that look like a bank transaction are kept; everything else is ignored and never stored.
 */
object AlertStore {
  private const val PREFS = "outlast_bank_alerts"
  private const val KEY = "pending"
  private const val MAX = 100

  /** Banking apps we know by package name. Apps whose name mentions a bank are also accepted. */
  private val BANK_PACKAGES = setOf(
    "za.co.fnb.connect.itt",
    "za.co.nedbank",
  )

  /** Default SMS apps: bank SMS alerts show up as notifications from these. */
  private val SMS_PACKAGES = setOf(
    "com.google.android.apps.messaging",
    "com.samsung.android.messaging",
    "com.android.mms",
    "com.android.messaging",
  )

  private val BANK_WORDS = listOf("bank", "capitec", "absa", "fnb", "nedbank", "tyme", "discovery", "standard bank", "investec", "bank zero")
  private val AMOUNT = Regex("""\bR\s?\d""")
  private val TRANSACTION = Regex(
    """(?i)\b(purchase|paid|payment|pmt|debit|credit|withdraw|withdrawal|received|deposit|transfer|spent|card|money in|money out|reserved|declined)\b"""
  )

  fun isCandidate(pkg: String, label: String, title: String, text: String): Boolean {
    val body = "$title $text"
    if (!AMOUNT.containsMatchIn(body) || !TRANSACTION.containsMatchIn(body)) return false
    if (pkg in BANK_PACKAGES || pkg in SMS_PACKAGES) return true
    // Check the app name and the package id: on newer Android the name can be hidden, the id never is.
    val name = "$label $pkg".lowercase()
    return BANK_WORDS.any { name.contains(it) }
  }

  @Synchronized
  fun add(context: Context, key: String, pkg: String, label: String, title: String, text: String, postedAt: Long) {
    val list = read(context)
    val id = "$key@$postedAt"
    for (i in 0 until list.length()) {
      val o = list.optJSONObject(i) ?: continue
      // Same notification updated, or the same text twice within a minute: keep one.
      if (o.optString("id") == id) return
      if (o.optString("text") == text && Math.abs(o.optLong("postedAt") - postedAt) < 60_000) return
    }
    val item = JSONObject()
      .put("id", id)
      .put("app", label)
      .put("package", pkg)
      .put("title", title)
      .put("text", text)
      .put("postedAt", postedAt)
    val out = JSONArray().put(item)
    for (i in 0 until minOf(list.length(), MAX - 1)) out.put(list.get(i))
    write(context, out)
  }

  @Synchronized
  fun all(context: Context): String = read(context).toString()

  @Synchronized
  fun remove(context: Context, ids: List<String>) {
    val drop = ids.toSet()
    val list = read(context)
    val out = JSONArray()
    for (i in 0 until list.length()) {
      val o = list.optJSONObject(i) ?: continue
      if (o.optString("id") !in drop) out.put(o)
    }
    write(context, out)
  }

  @Synchronized
  fun clear(context: Context) = write(context, JSONArray())

  private fun read(context: Context): JSONArray {
    val raw = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, null) ?: return JSONArray()
    return try { JSONArray(raw) } catch (e: Exception) { JSONArray() }
  }

  private fun write(context: Context, list: JSONArray) {
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY, list.toString()).apply()
  }
}
