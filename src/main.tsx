import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Application } from './ecrans/Application';
import './styles.css';

createRoot(document.getElementById('racine')!).render(<StrictMode><Application /></StrictMode>);
