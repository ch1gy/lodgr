// ─────────────────────────────────────────────────────────────────────────────
// main.tsx — Vite entry point.
//
// We apply the theme synchronously BEFORE React mounts so users on dark
// systems never see a light-mode flash. Order matters here:
//   1. import the global stylesheet (so tokens are available)
//   2. set [data-theme] on <html>
//   3. mount React
// ─────────────────────────────────────────────────────────────────────────────

import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { applyInitialThemeSync } from './theme/ThemeContext';
// Fonts are served from this origin (the production CSP allows no third-party
// hosts). Each file pulls in every subset; the browser downloads only the
// ones a page actually needs.
import '@fontsource/archivo-narrow/400.css';
import '@fontsource/archivo-narrow/500.css';
import '@fontsource/archivo-narrow/400-italic.css';
import '@fontsource/archivo-narrow/500-italic.css';
import '@fontsource/dm-mono/300.css';
import '@fontsource/dm-mono/400.css';
import '@fontsource/dm-mono/500.css';
import '@fontsource/dm-serif-display/400.css';
import '@fontsource/dm-serif-display/400-italic.css';
import './styles/global.css';
import './styles/tokens.css';
import './styles/legacy-aliases.css';
import './styles/legacy-base.css';
import './styles/buttons.css';

applyInitialThemeSync();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
