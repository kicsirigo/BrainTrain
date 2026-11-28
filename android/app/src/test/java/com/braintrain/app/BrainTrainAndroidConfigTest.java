package com.braintrain.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import java.io.File;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import org.junit.Test;

public class BrainTrainAndroidConfigTest {

    private static String readUtf8(File file) throws IOException {
        return new String(Files.readAllBytes(file.toPath()), StandardCharsets.UTF_8);
    }

    @Test
    public void mainActivityPackageMatchesApplicationId() {
        assertEquals("com.braintrain.app", MainActivity.class.getPackage().getName());
    }

    @Test
    public void stringsXmlDefinesBrainTrainAppName() throws Exception {
        File stringsFile = new File("src/main/res/values/strings.xml");
        assertTrue("strings.xml should exist", stringsFile.exists());
        String xml = readUtf8(stringsFile);
        assertTrue(xml.contains("<string name=\"app_name\">BrainTrain</string>"));
        assertTrue(xml.contains("<string name=\"package_name\">com.braintrain.app</string>"));
    }

    @Test
    public void manifestLocksPortraitOrientation() throws Exception {
        File manifestFile = new File("src/main/AndroidManifest.xml");
        assertTrue("AndroidManifest.xml should exist", manifestFile.exists());
        String xml = readUtf8(manifestFile);
        assertTrue(xml.contains("android:screenOrientation=\"portrait\""));
    }

    @Test
    public void capacitorAssetsContainRelativeWebBundle() throws Exception {
        File indexHtml = new File("src/main/assets/public/index.html");
        File capConfig = new File("src/main/assets/capacitor.config.json");
        assertTrue("Synced web index.html should exist", indexHtml.exists());
        assertTrue("Synced capacitor.config.json should exist", capConfig.exists());

        String html = readUtf8(indexHtml);
        assertTrue(html.contains("./assets/"));
        assertFalse("Web bundle must use relative paths for Android WebView", html.contains("src=\"/assets/"));

        String configJson = readUtf8(capConfig);
        assertTrue(configJson.contains("\"appId\": \"com.braintrain.app\""));
        assertTrue(configJson.contains("\"appName\": \"BrainTrain\""));
    }
}
