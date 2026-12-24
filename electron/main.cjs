// Versão de PC: abre o mesmo jogo do site em uma janela própria, sem depender de internet.
const { app, BrowserWindow, Menu, shell } = require('electron');
const path = require('node:path');

if (!app.requestSingleInstanceLock()) app.quit();
let win;
function open() {
  win = new BrowserWindow({
    width: 1366, height: 768, minWidth: 900, minHeight: 540, backgroundColor: '#071233', title: 'Futsal World', show: false,
    icon: path.join(__dirname, '..', 'dist', 'icon-512.png'),
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  // deixa o jogo ler as imagens do pacote de escudos que a pessoa carregar; só imagens
  win.webContents.session.webRequest.onHeadersReceived({ urls: ['https://*/*'] }, (d, done) => {
    const h = d.responseHeaders ?? {}, k = Object.keys(h).find((x) => x.toLowerCase() === 'content-type');
    if (!k || !h[k][0].startsWith('image/')) return done({});
    for (const x of Object.keys(h)) if (x.toLowerCase() === 'access-control-allow-origin') delete h[x];
    done({ responseHeaders: { ...h, 'Access-Control-Allow-Origin': ['*'] } });
  });
  Menu.setApplicationMenu(null);
  win.once('ready-to-show', () => { win.maximize(); win.show(); });
  win.webContents.on('before-input-event', (e, i) => {
    if (i.type === 'keyDown' && (i.key === 'F11' || (i.alt && i.key === 'Enter'))) { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
  });
  // links externos abrem no navegador; a janela do jogo nunca sai do jogo
  win.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith('https://')) void shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  void win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
}
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(open);
app.on('window-all-closed', () => app.quit());
