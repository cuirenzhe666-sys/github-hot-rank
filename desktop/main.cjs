const { app, BrowserWindow, Menu, dialog, session, shell } = require("electron");
const path = require("node:path");
const config = require("./app-config.json");
const home = new URL(config.url);
let mainWindow;

function isTrusted(value) {
  try { return new URL(value).origin === home.origin; } catch { return false; }
}
async function openExternal(value) {
  try {
    const target = new URL(value);
    if (target.protocol !== "https:" || target.username || target.password) return;
    if (target.hostname !== "github.com") {
      const result = await dialog.showMessageBox(mainWindow, {
        type: "question", buttons: ["取消", "在浏览器打开"], defaultId: 0, cancelId: 0,
        message: "是否在系统浏览器中打开外部网站？", detail: target.href
      });
      if (result.response !== 1) return;
    }
    await shell.openExternal(target.href);
  } catch (error) { console.error("External link failed:", error.message); }
}
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280, height: 850, minWidth: 800, minHeight: 600,
    show: !process.argv.includes("--smoke-test"),
    title: "GitHub 热榜", backgroundColor: "#0d1117", icon: path.join(__dirname, "icon.png"),
    webPreferences: {
      nodeIntegration: false, contextIsolation: true, sandbox: true,
      webSecurity: true, allowRunningInsecureContent: false, webviewTag: false
    }
  });
  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (!isTrusted(url)) { event.preventDefault(); void openExternal(url); }
  });
  mainWindow.webContents.on("will-redirect", (event, url) => {
    if (!isTrusted(url)) event.preventDefault();
  });
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    void openExternal(url); return { action: "deny" };
  });
  mainWindow.webContents.on("did-finish-load", () => {
    if (isTrusted(mainWindow.webContents.getURL())) {
      void mainWindow.webContents.insertCSS('button[aria-label="安装应用到本机"] { display: none !important; }');
    }
  });
  mainWindow.webContents.on("did-fail-load", async (_event, code, description, _url, isMainFrame) => {
    if (!isMainFrame || code === -3) return;
    const { response } = await dialog.showMessageBox(mainWindow, {
      type: "warning", buttons: ["重试", "关闭"], defaultId: 0,
      message: "无法连接 GitHub 热榜", detail: "请检查网络连接。该客户端需要联网使用。\n" + description
    });
    if (response === 0) void mainWindow.loadURL(config.url).catch(() => {});
    else mainWindow.close();
  });
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: "应用", submenu: [
      { label: "重新加载", accelerator: "CmdOrCtrl+R", click: () => mainWindow.loadURL(config.url).catch(() => {}) },
      { label: "返回榜单首页", click: () => mainWindow.loadURL(config.url).catch(() => {}) },
      { type: "separator" }, { role: "quit", label: "退出" }
    ] },
    { label: "编辑", submenu: [{ role: "copy", label: "复制" }, { role: "paste", label: "粘贴" }, { role: "selectAll", label: "全选" }] },
    { label: "查看", submenu: [{ role: "resetZoom", label: "重置缩放" }, { role: "zoomIn", label: "放大" }, { role: "zoomOut", label: "缩小" }, { role: "togglefullscreen", label: "全屏" }] },
    { label: "帮助", submenu: [{ label: "GitHub 项目主页", click: () => openExternal(config.repository) }, { label: "关于", click: () => dialog.showMessageBox(mainWindow, { message: "GitHub 热榜 " + app.getVersion(), detail: "联网客户端 · MIT License\nWindows 安装包由项目作者自行发布。" }) }] }
  ]));
  void mainWindow.loadURL(config.url).catch(() => {});
}
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => { if (mainWindow) { if (mainWindow.isMinimized()) mainWindow.restore(); mainWindow.focus(); } });
  app.whenReady().then(() => {
    app.setAppUserModelId("cn.githubhotrank.desktop");
    session.defaultSession.setPermissionRequestHandler((contents, permission, callback) => {
      callback(isTrusted(contents.getURL()) && permission === "clipboard-sanitized-write");
    });
    session.defaultSession.setPermissionCheckHandler((_contents, permission, origin) => isTrusted(origin) && permission === "clipboard-sanitized-write");
    // The hosting gateway requires its public share code on requests; do not send it to other hosts.
    session.defaultSession.webRequest.onBeforeRequest({ urls: [home.origin + "/*"] }, (details, callback) => {
      const target = new URL(details.url);
      if (!target.searchParams.has("sharecode")) {
        target.searchParams.set("sharecode", home.searchParams.get("sharecode"));
        callback({ redirectURL: target.href });
      } else callback({});
    });
    createWindow();
    if (process.argv.includes("--smoke-test")) {
      const timeout = setTimeout(() => { console.error("Desktop smoke test timed out"); app.exit(1); }, 60000);
      mainWindow.webContents.once("did-finish-load", async () => {
        try {
          const result = await mainWindow.webContents.executeJavaScript(`(async () => {
            const response = await fetch('/api/trending?period=daily');
            const data = await response.json();
            return { title: document.title, status: response.status, repos: data.repos?.length || 0, requireExposed: typeof require !== 'undefined', processExposed: typeof process !== 'undefined' };
          })()`);
          console.log("DESKTOP_SMOKE_TEST", JSON.stringify(result));
          clearTimeout(timeout);
          app.exit(result.status === 200 && result.repos > 0 && !result.requireExposed && !result.processExposed ? 0 : 1);
        } catch (error) { console.error(error.message); clearTimeout(timeout); app.exit(1); }
      });
    }
  });
  app.on("window-all-closed", () => app.quit());
}
