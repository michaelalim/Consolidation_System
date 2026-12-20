// Installer settings for the Regional Office funds app: the same as the Region VI app
// (package.json "build"), with its own name, app ID, files and installer names, so the two
// apps install side by side and keep separate saved data.
const pkg = require('./package.json');
const base = pkg.build;

const NAME = 'DepEd Regional Office VI Fund Statements';

module.exports = {
  ...base,
  appId: 'ph.gov.deped.ro6.funds',
  productName: NAME,
  // The funds app keeps its own version number (desktop/package.json "fundsVersion")
  extraMetadata: { appVariant: 'funds', version: pkg.fundsVersion },
  files: base.files
    .map((f) => (typeof f === 'object' && f.from === '../dist' ? { ...f, from: '../dist-funds' } : f))
    .map((f) => (typeof f === 'string' && f.startsWith('icons/') ? f.replace('icons/', 'icons-funds/') : f)),
  // Its own icon: the DepEd logo in a teal frame with a "FUNDS" band (desktop/icons/make-icons.py)
  win: { ...base.win, icon: 'icons-funds/icon.ico' },
  mac: { ...base.mac, icon: 'icons-funds/icon.png' },
  linux: { ...base.linux, icon: 'icons-funds/icon.png' },
  nsis: {
    ...base.nsis,
    shortcutName: NAME,
    uninstallDisplayName: NAME,
    installerIcon: 'icons-funds/icon.ico',
    uninstallerIcon: 'icons-funds/icon.ico',
    installerHeaderIcon: 'icons-funds/icon.ico',
    artifactName: 'DepEd-RO6-Fund-Statements-Windows-Setup-${version}.${ext}',
  },
  portable: {
    ...base.portable,
    artifactName: 'DepEd-RO6-Fund-Statements-Windows-Portable-${version}.${ext}',
  },
  dmg: {
    ...base.dmg,
    title: NAME,
    artifactName: 'DepEd-RO6-Fund-Statements-Mac-${version}.${ext}',
  },
};
