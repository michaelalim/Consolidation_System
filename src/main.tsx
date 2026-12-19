import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { ThemeProvider } from './context/ThemeContext';
import './index.css';
import { applyStartingData, installDesktopBackupHook } from './utils/backup';
import { installStatementPrint } from './utils/statementPrint';
import { installEasyView } from './utils/easyView';
import { installRowGuides } from './utils/rowGuides';
import { IS_FUNDS_APP } from './appVariant';

// New installs start with the official data (data/starting-data.json), and every copy
// picks up the official remembered Excel matches. Must run before the app reads storage.
applyStartingData();
installStatementPrint();
installEasyView();
installRowGuides();
if (IS_FUNDS_APP) document.documentElement.setAttribute('data-app', 'funds');
installDesktopBackupHook();

createRoot(document.getElementById('root')!).render(
  <ThemeProvider>
    <App />
  </ThemeProvider>
);
