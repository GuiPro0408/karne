import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { DemoDonnees } from './demo/DemoDonnees';
import './styles.css';

createRoot(document.getElementById('racine')!).render(
  <StrictMode>
    <DemoDonnees />
  </StrictMode>,
);
