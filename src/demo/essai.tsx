import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../styles.css';
import { BancSauvegarde } from './BancSauvegarde';

createRoot(document.getElementById('racine')!).render(<StrictMode><BancSauvegarde /></StrictMode>);
