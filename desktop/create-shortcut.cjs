const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync, execSync } = require('child_process');

const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_INDEX = path.join(ROOT_DIR, 'dist', 'index.html');
const APP_TITLE = 'DepEd Region VI Financial Statements';

function ensureBuiltDist() {
  if (!fs.existsSync(DIST_INDEX)) {
    console.log('Building production bundle first...');
    execSync('npm run build', { cwd: ROOT_DIR, stdio: 'inherit' });
  }
}

function createPngIco(pngPath, icoPath) {
  const pngData = fs.readFileSync(pngPath);
  // PNG-encoded ICO header (6-byte ICONDIR + 16-byte ICONDIRENTRY + PNG payload)
  const header = Buffer.alloc(22);
  header.writeUInt16LE(0, 0); // Reserved
  header.writeUInt16LE(1, 2); // Type: 1 = ICO
  header.writeUInt16LE(1, 4); // Image count: 1
  header.writeUInt8(192, 6); // Width (192px)
  header.writeUInt8(192, 7); // Height (192px)
  header.writeUInt8(0, 8); // Color count
  header.writeUInt8(0, 9); // Reserved
  header.writeUInt16LE(1, 10); // Color planes
  header.writeUInt16LE(32, 12); // Bits per pixel
  header.writeUInt32LE(pngData.length, 14); // Image size in bytes
  header.writeUInt32LE(22, 18); // Offset to image data
  fs.writeFileSync(icoPath, Buffer.concat([header, pngData]));
}

function setupWindowsShortcut() {
  const pngSource = path.join(ROOT_DIR, 'public', 'pwa-192x192.png');
  const icoPath = path.join(__dirname, 'deped-icon.ico');
  if (fs.existsSync(pngSource)) {
    createPngIco(pngSource, icoPath);
  }

  const launchScript = path.join(__dirname, 'launch-app.cjs');
  const vbsPath = path.join(__dirname, 'launch-hidden.vbs');
  const nodeExe = process.execPath;

  const vbsContent = [
    'Set WshShell = CreateObject("WScript.Shell")',
    `WshShell.Run """" & "${nodeExe.replace(/"/g, '""')}" & """ """ & "${launchScript.replace(/"/g, '""')}" & """", 0, False`,
    '',
  ].join('\r\n');
  fs.writeFileSync(vbsPath, vbsContent, 'utf8');

  const psScript = `
$WshShell = New-Object -ComObject WScript.Shell
$DesktopDir = [Environment]::GetFolderPath('Desktop')
$StartMenuDir = Join-Path ([Environment]::GetFolderPath('Programs')) ''
foreach ($Dir in @($DesktopDir, $StartMenuDir)) {
  if ($Dir -and (Test-Path $Dir)) {
    $ShortcutPath = Join-Path $Dir '${APP_TITLE}.lnk'
    $Shortcut = $WshShell.CreateShortcut($ShortcutPath)
    $Shortcut.TargetPath = 'wscript.exe'
    $Shortcut.Arguments = '"${vbsPath.replace(/'/g, "''")}"'
    $Shortcut.WorkingDirectory = '${ROOT_DIR.replace(/'/g, "''")}'
    if (Test-Path '${icoPath.replace(/'/g, "''")}') {
      $Shortcut.IconLocation = '${icoPath.replace(/'/g, "''")},0'
    }
    $Shortcut.Description = 'Open ${APP_TITLE} as a standalone Desktop App'
    $Shortcut.Save()
  }
}
Write-Output $DesktopDir
`;

  const desktopOut = execFileSync(
    'powershell.exe',
    ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', psScript],
    { encoding: 'utf8' }
  ).trim();

  console.log('');
  console.log(`Created Desktop Application shortcut: ${path.join(desktopOut, `${APP_TITLE}.lnk`)}`);
  console.log('You can double-click it anytime — no .bat file or command window will open.');
}

function setupMacAppBundle() {
  const desktopDir = path.join(os.homedir(), 'Desktop');
  const appBundle = path.join(desktopDir, `${APP_TITLE}.app`);
  const contentsDir = path.join(appBundle, 'Contents');
  const macOsDir = path.join(contentsDir, 'MacOS');
  const resourcesDir = path.join(contentsDir, 'Resources');

  fs.mkdirSync(macOsDir, { recursive: true });
  fs.mkdirSync(resourcesDir, { recursive: true });

  const infoPlist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key>
  <string>${APP_TITLE}</string>
  <key>CFBundleDisplayName</key>
  <string>${APP_TITLE}</string>
  <key>CFBundleIdentifier</key>
  <string>ph.gov.deped.ro6.fs.launcher</string>
  <key>CFBundleVersion</key>
  <string>1.0.0</string>
  <key>CFBundleExecutable</key>
  <string>DepEdRO6FS</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
</dict>
</plist>
`;
  fs.writeFileSync(path.join(contentsDir, 'Info.plist'), infoPlist, 'utf8');

  const launchScript = path.join(__dirname, 'launch-app.cjs');
  const execFile = path.join(macOsDir, 'DepEdRO6FS');
  const shellLauncher = `#!/bin/bash
"${process.execPath}" "${launchScript}" >/dev/null 2>&1 &
`;
  fs.writeFileSync(execFile, shellLauncher, { mode: 0o755 });
  fs.chmodSync(execFile, 0o755);

  console.log('');
  console.log(`Created macOS Application: ${appBundle}`);
  console.log('Double-click it from your Desktop (or drag it into Applications) anytime!');
}

ensureBuiltDist();

if (process.platform === 'win32') {
  setupWindowsShortcut();
} else if (process.platform === 'darwin') {
  setupMacAppBundle();
} else {
  console.log('Desktop shortcut creation is supported on Windows and macOS.');
  console.log('On Linux, run: node desktop/launch-app.cjs');
}
