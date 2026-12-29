import { Component, type ReactNode } from 'react';
import { ContexteTextes } from '../textes';
import { Alerte, Bouton } from './elements';

/** Une erreur d'affichage ne doit pas laisser une page blanche : les données, elles, sont dans la base. */
export class Panne extends Component<{ children: ReactNode }, { enPanne: boolean }> {
  static override contextType = ContexteTextes;
  declare context: React.ContextType<typeof ContexteTextes>;
  override state = { enPanne: false };
  static getDerivedStateFromError() { return { enPanne: true }; }
  override render() {
    if (!this.state.enPanne) return this.props.children;
    return <div className="mx-auto max-w-xl space-y-4 p-8"><Alerte>{this.context.panne}</Alerte><Bouton onClick={() => location.reload()}>{this.context.recharger}</Bouton></div>;
  }
}
