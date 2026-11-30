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

// App icon (DepEd logo), built by desktop/icons/make-icons.py
const ICON_ICO = path.join(__dirname, 'icons', 'icon.ico');
const ICON_PNG = path.join(__dirname, 'icons', 'icon.png');

function setupWindowsShortcut() {
  const icoPath = path.join(__dirname, 'deped-icon.ico');
  if (fs.existsSync(ICON_ICO)) {
    fs.copyFileSync(ICON_ICO, icoPath);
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
  <key>CFBundleIconFile</key>
  <string>AppIcon</string>
</dict>
</plist>
`;
  fs.writeFileSync(path.join(contentsDir, 'Info.plist'), infoPlist, 'utf8');

  // App icon: turn the DepEd logo PNG into a macOS .icns with the built-in sips and iconutil tools
  try {
    const iconset = path.join(os.tmpdir(), 'DepEdRO6FS.iconset');
    fs.rmSync(iconset, { recursive: true, force: true });
    fs.mkdirSync(iconset, { recursive: true });
    for (const size of [16, 32, 128, 256, 512]) {
      execSync(`sips -z ${size} ${size} "${ICON_PNG}" --out "${path.join(iconset, `icon_${size}x${size}.png`)}"`, { stdio: 'ignore' });
      execSync(`sips -z ${size * 2} ${size * 2} "${ICON_PNG}" --out "${path.join(iconset, `icon_${size}x${size}@2x.png`)}"`, { stdio: 'ignore' });
    }
    execSync(`iconutil -c icns "${iconset}" -o "${path.join(resourcesDir, 'AppIcon.icns')}"`, { stdio: 'ignore' });
    fs.rmSync(iconset, { recursive: true, force: true });
    // Make Finder pick up the new icon
    execSync(`touch "${appBundle}"`, { stdio: 'ignore' });
  } catch {
    console.log('(Could not set the app icon; the app will still work.)');
  }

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
