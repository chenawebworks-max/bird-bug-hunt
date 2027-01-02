package com.chenawebworks.birdbughunt;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;

import android.content.pm.ActivityInfo;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.WebSettings;
import android.webkit.WebView;

import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.annotation.Config;

@RunWith(RobolectricTestRunner.class)
@Config(sdk = 34)
public class MainActivityInputTest {
    @Test
    public void webViewAcceptsKeyboardFocusAndKeepsTouches() throws Exception {
        MainActivity activity = Robolectric.buildActivity(MainActivity.class).setup().get();
        WebView webView = findWebView(activity.findViewById(android.R.id.content));
        assertNotNull(webView);

        WebSettings settings = webView.getSettings();
        assertTrue(settings.getJavaScriptEnabled());
        assertTrue(settings.getDomStorageEnabled());
        assertTrue(webView.isFocusable());
        assertTrue(webView.isFocusableInTouchMode());

        ActivityInfo info = activity.getPackageManager()
                .getActivityInfo(activity.getComponentName(), 0);
        int adjust = info.softInputMode & WindowManager.LayoutParams.SOFT_INPUT_MASK_ADJUST;
        assertEquals(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE, adjust);

        webView.clearFocus();
        assertFalse(webView.hasFocus());
        long now = System.currentTimeMillis();
        MotionEvent down = MotionEvent.obtain(now, now, MotionEvent.ACTION_DOWN, 40f, 80f, 0);
        boolean consumed = webView.dispatchTouchEvent(down);
        down.recycle();
        assertTrue(webView.hasFocus());
        // The listener must not swallow the tap, or the name field never receives it.
        assertTrue(consumed || !webView.hasOnClickListeners());
    }

    private static WebView findWebView(View view) {
        if (view instanceof WebView) return (WebView) view;
        if (view instanceof ViewGroup) {
            ViewGroup group = (ViewGroup) view;
            for (int i = 0; i < group.getChildCount(); i++) {
                WebView found = findWebView(group.getChildAt(i));
                if (found != null) return found;
            }
        }
        return null;
    }
}
