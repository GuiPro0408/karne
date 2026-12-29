import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Application } from './ecrans/Application';
import { ecouterInstallation } from './hors-ligne/installation';
import { preparerHorsLigne } from './hors-ligne/service';
import './styles.css';

ecouterInstallation();
preparerHorsLigne();
createRoot(document.getElementById('racine')!).render(<StrictMode><Application /></StrictMode>);
