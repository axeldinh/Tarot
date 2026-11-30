import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { installNativeBack } from './state/back.ts';
// The deck's two typefaces, bundled so the app never fetches a font: Bodoni
// Moda for titles, card indices and scores, Geist for everything else. Latin
// only (French accents included), and only the weights actually used.
import '@fontsource/bodoni-moda/latin-600.css';
import '@fontsource/bodoni-moda/latin-600-italic.css';
import '@fontsource/bodoni-moda/latin-700.css';
import '@fontsource/geist/latin-400.css';
import '@fontsource/geist/latin-600.css';
import '@fontsource/geist/latin-700.css';
import './styles.css';

const root = document.getElementById('root');
/* c8 ignore next */
if (!root) throw new Error('#root is missing from index.html');

installNativeBack();

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
