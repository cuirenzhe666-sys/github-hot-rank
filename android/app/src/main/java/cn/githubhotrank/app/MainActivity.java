package cn.githubhotrank.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.ServiceWorkerClient;
import android.webkit.ServiceWorkerController;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public final class MainActivity extends Activity {
    private static final String HOST = "wbapp-qo97rdh9k2oclqgihcau0b.app.workbuddy.cc";
    private static final String SHARE_CODE = "Y5ZZL73JDN";
    private static final String HOME = "https://" + HOST + "/?sharecode=" + SHARE_CODE;
    private WebView web;
    private ProgressBar progress;
    private TextView errorView;
    private boolean mainFrameFailed;

    private boolean isTrusted(Uri uri) {
        return "https".equals(uri.getScheme()) && HOST.equals(uri.getHost()) && (uri.getPort() == -1 || uri.getPort() == 443);
    }
    private int dp(int value) { return Math.round(value * getResources().getDisplayMetrics().density); }
    @Override public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(Color.rgb(13, 17, 23));
        getWindow().setNavigationBarColor(Color.rgb(13, 17, 23));
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.rgb(13, 17, 23));
        root.setOnApplyWindowInsetsListener((view, insets) -> {
            view.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(), insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets.consumeSystemWindowInsets();
        });
        LinearLayout bar = new LinearLayout(this);
        TextView title = new TextView(this);
        title.setText("GitHub 热榜"); title.setTextColor(Color.WHITE); title.setTextSize(17);
        title.setGravity(android.view.Gravity.CENTER_VERTICAL); title.setPadding(dp(12), 0, 0, 0);
        bar.addView(title, new LinearLayout.LayoutParams(0, dp(48), 1));
        Button refresh = new Button(this); refresh.setText("刷新"); refresh.setOnClickListener(view -> loadHome());
        bar.addView(refresh, new LinearLayout.LayoutParams(dp(80), dp(48)));
        root.addView(bar);
        progress = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        root.addView(progress, new LinearLayout.LayoutParams(-1, dp(3)));
        errorView = new TextView(this);
        errorView.setText("无法连接热榜，请检查网络后点击上方刷新。\n本应用需要联网使用。");
        errorView.setTextColor(Color.WHITE); errorView.setPadding(dp(16), dp(20), dp(16), dp(20));
        errorView.setVisibility(View.GONE); root.addView(errorView);
        web = new WebView(this); web.setBackgroundColor(Color.rgb(13, 17, 23));
        root.addView(web, new LinearLayout.LayoutParams(-1, 0, 1)); setContentView(root);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true); settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false); settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportMultipleWindows(false); settings.setJavaScriptCanOpenWindowsAutomatically(false);
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, false);
        ServiceWorkerController.getInstance().setServiceWorkerClient(new ServiceWorkerClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebResourceRequest request) { return intercept(request); }
        });
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (isTrusted(request.getUrl())) return false;
                if (request.isForMainFrame()) runOnUiThread(() -> openExternal(request.getUrl()));
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) { return intercept(request); }
            @Override public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
                mainFrameFailed = false; errorView.setVisibility(View.GONE); progress.setVisibility(View.VISIBLE);
            }
            @Override public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) { mainFrameFailed = true; errorView.setVisibility(View.VISIBLE); }
            }
            @Override public void onPageFinished(WebView view, String url) {
                progress.setVisibility(View.GONE);
                if (!mainFrameFailed && isTrusted(Uri.parse(url))) {
                    view.evaluateJavascript("(function(){var s=document.createElement('style');s.textContent='button[aria-label=\"安装应用到本机\"]{display:none!important}';document.head.appendChild(s)})()", null);
                }
                CookieManager.getInstance().flush();
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onProgressChanged(WebView view, int value) { progress.setProgress(value); }
        });
        if (savedInstanceState == null || web.restoreState(savedInstanceState) == null) loadHome();
    }
    private void loadHome() { mainFrameFailed = false; errorView.setVisibility(View.GONE); web.loadUrl(HOME); }
    private void openExternal(Uri uri) {
        if (!"https".equals(uri.getScheme()) || uri.getHost() == null || uri.getUserInfo() != null) return;
        Runnable open = () -> {
            try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); }
            catch (ActivityNotFoundException error) { new AlertDialog.Builder(this).setMessage("没有可打开此链接的浏览器").setPositiveButton("确定", null).show(); }
        };
        if ("github.com".equals(uri.getHost())) open.run();
        else new AlertDialog.Builder(this).setTitle("在浏览器打开外部网站？").setMessage(uri.toString()).setNegativeButton("取消", null).setPositiveButton("打开", (dialog, which) -> open.run()).show();
    }
    // Append the hosting gateway's public share code only to requests for this app's HTTPS origin.
    private WebResourceResponse intercept(WebResourceRequest request) {
        Uri uri = request.getUrl();
        if (!isTrusted(uri) || !"GET".equals(request.getMethod())) return null;
        HttpURLConnection connection = null;
        try {
            if (uri.getQueryParameter("sharecode") == null) uri = uri.buildUpon().appendQueryParameter("sharecode", SHARE_CODE).build();
            connection = (HttpURLConnection) new URL(uri.toString()).openConnection();
            connection.setConnectTimeout(20000); connection.setReadTimeout(30000); connection.setInstanceFollowRedirects(false);
            for (Map.Entry<String, String> entry : request.getRequestHeaders().entrySet()) {
                String key = entry.getKey();
                if (!key.equalsIgnoreCase("accept-encoding") && !key.equalsIgnoreCase("host") && !key.equalsIgnoreCase("connection")) connection.setRequestProperty(key, entry.getValue());
            }
            connection.setRequestProperty("Accept-Encoding", "identity");
            String cookies = CookieManager.getInstance().getCookie(uri.toString());
            if (cookies != null) connection.setRequestProperty("Cookie", cookies);
            int status = connection.getResponseCode();
            if (status >= 300 && status < 400) { connection.disconnect(); return null; }
            Map<String, String> headers = new HashMap<>();
            for (Map.Entry<String, List<String>> entry : connection.getHeaderFields().entrySet()) {
                if (entry.getKey() != null) headers.put(entry.getKey(), String.join(", ", entry.getValue()));
                if ("Set-Cookie".equalsIgnoreCase(entry.getKey())) for (String value : entry.getValue()) CookieManager.getInstance().setCookie(uri.toString(), value);
            }
            String contentType = connection.getContentType();
            String mime = contentType == null ? "application/octet-stream" : contentType.split(";")[0].trim();
            InputStream body = status >= 400 ? connection.getErrorStream() : connection.getInputStream();
            final HttpURLConnection active = connection;
            InputStream stream = body == null ? new java.io.ByteArrayInputStream(new byte[0]) : new FilterInputStream(body) {
                @Override public void close() throws IOException { try { super.close(); } finally { active.disconnect(); } }
            };
            String reason = connection.getResponseMessage();
            return new WebResourceResponse(mime, "UTF-8", status, reason == null || reason.isEmpty() ? "Response" : reason, headers, stream);
        } catch (Exception error) { if (connection != null) connection.disconnect(); return null; }
    }
    @Override public void onBackPressed() { if (web.canGoBack()) web.goBack(); else super.onBackPressed(); }
    @Override protected void onSaveInstanceState(Bundle state) { web.saveState(state); super.onSaveInstanceState(state); }
    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }
}
