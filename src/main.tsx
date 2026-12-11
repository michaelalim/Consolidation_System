import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { ThemeProvider } from './context/ThemeContext';
import './index.css';
import { applyStartingData } from './utils/backup';

// New installs start with the official data (data/starting-data.json), and every copy
// picks up the official remembered Excel matches. Must run before the app reads storage.
applyStartingData();

createRoot(document.getElementById('root')!).render(
  <ThemeProvider>
    <App />
  </ThemeProvider>
);
