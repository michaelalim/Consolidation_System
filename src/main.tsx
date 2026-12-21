import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { ThemeProvider } from './context/ThemeContext';
import './index.css';
import { applyStartingData, installDesktopBackupHook } from './utils/backup';
import { installStatementPrint } from './utils/statementPrint';
import { installRowGuides } from './utils/rowGuides';
import { IS_FUNDS_APP } from './appVariant';

// New installs start with the official data (data/starting-data.json), and every copy
// picks up the official remembered Excel matches. Must run before the app reads storage.
applyStartingData();
installStatementPrint();
installRowGuides();
// Easy view: RO Consolidation App only (removed from the Region VI app)
if (IS_FUNDS_APP) document.documentElement.setAttribute('data-app', 'funds');
// RO app: page numbers at the bottom of printouts (the Region VI app prints none)
if (IS_FUNDS_APP) {
  const style = document.createElement('style');
  style.textContent =
    "@media print { @page { @bottom-center { content: 'Page ' counter(page) ' of ' counter(pages); font-family: 'Times New Roman', Times, serif; font-size: 9pt; color: #444; } } }";
  document.head.appendChild(style);
}
installDesktopBackupHook();

createRoot(document.getElementById('root')!).render(
  <ThemeProvider>
    <App />
  </ThemeProvider>
);
