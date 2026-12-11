package app.ledgerloop.mobile

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.os.Message
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import org.json.JSONObject

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        webView = WebView(this)
        setContentView(webView)

        val cookieManager = CookieManager.getInstance()
        cookieManager.setAcceptCookie(true)
        cookieManager.setAcceptThirdPartyCookies(webView, true)

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            cacheMode = WebSettings.LOAD_DEFAULT
            setSupportMultipleWindows(true)
            javaScriptCanOpenWindowsAutomatically = true
        }

        webView.addJavascriptInterface(LedgerLoopBridge(this), "LedgerLoopAndroid")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
                val url = request?.url?.toString() ?: return false
                val host = Uri.parse(url).host.orEmpty()
                val baseHost = Uri.parse(BuildConfig.LEDGERLOOP_APP_URL).host.orEmpty()
                return if (host == baseHost || host.endsWith("google.com") || host.endsWith("firebaseapp.com")) {
                    false
                } else {
                    startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                    true
                }
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onCreateWindow(
                view: WebView?,
                isDialog: Boolean,
                isUserGesture: Boolean,
                resultMsg: Message?
            ): Boolean {
                val transport = resultMsg?.obj as? WebView.WebViewTransport ?: return false
                val popupWebView = WebView(this@MainActivity)
                popupWebView.settings.javaScriptEnabled = true
                popupWebView.settings.domStorageEnabled = true
                transport.webView = popupWebView
                resultMsg.sendToTarget()
                return true
            }
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    finish()
                }
            }
        })

        loadTargetFromIntent(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        loadTargetFromIntent(intent)
    }

    private fun loadTargetFromIntent(intent: Intent?) {
        val quickParam = intent?.getStringExtra("quick")
            ?: intent?.data?.getQueryParameter("quick")
        val targetUrl = if (!quickParam.isNullOrBlank()) {
            "${BuildConfig.LEDGERLOOP_APP_URL}/?quick=$quickParam"
        } else {
            BuildConfig.LEDGERLOOP_APP_URL
        }
        webView.loadUrl(targetUrl)
    }

    private class LedgerLoopBridge(private val context: Context) {
        @JavascriptInterface
        fun syncWidgetData(jsonPayload: String) {
            try {
                val obj = JSONObject(jsonPayload)
                val prefs = context.getSharedPreferences(
                    LedgerLoopWidgetProvider.PREFS_NAME,
                    Context.MODE_PRIVATE
                )
                prefs.edit()
                    .putInt("todayCheckins", obj.optInt("todayCheckins", 0))
                    .putInt("streak", obj.optInt("streak", 0))
                    .putInt("xp", obj.optInt("xp", 0))
                    .putString("monthSpent", obj.optString("monthSpent", "$0"))
                    .apply()
                LedgerLoopWidgetProvider.updateAllWidgets(context)
            } catch (_: Exception) {
                // Ignore malformed widget payload
            }
        }
    }
}
