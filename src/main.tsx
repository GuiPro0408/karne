import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { DemoCalculs } from './demo/DemoCalculs';
import './styles.css';

createRoot(document.getElementById('racine')!).render(
  <StrictMode>
    <DemoCalculs />
  </StrictMode>,
);
