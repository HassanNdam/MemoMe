import type { Budget, Categorie, LigneBudget, MotAppris, Note } from '@memome/core'

/** Tout ce que l'appli enregistre : les listes de l'ADR-0005, une ligne par élément. */
export interface Donnees {
  categories: Categorie[]
  notes: Note[]
  budgets: Budget[]
  lignes: LigneBudget[]
  /** Les libellés rangés à la main : le dictionnaire les apprend (table label_dictionary). */
  dictionnaire: MotAppris[]
}

/** Ce qu'on enregistre en une fois : tout passe, ou rien. */
export type Ecriture = Partial<Donnees>

/**
 * Là où vivent les données : IndexedDB sur l'appareil, ou la mémoire (données d'exemple, tests).
 * L'appli n'écrit et ne lit que par lui ; le serveur passe par la file d'envoi (DepotSynchro).
 */
export interface Depot {
  /** Les données tout de suite quand le dépôt les a déjà (mémoire) ; sinon null. */
  immediates(): Donnees | null
  /**
   * Appelle `rappel` avec toutes les données dès qu'elles sont lues, puis à chaque changement,
   * y compris depuis un autre onglet. Renvoie de quoi arrêter d'écouter.
   */
  surveiller(rappel: (d: Donnees) => void, erreur: (e: unknown) => void): () => void
  ecrire(e: Ecriture): Promise<void>
}

/** Ce que la synchronisation se rappelle : jusqu'où elle a reçu, et la génération du compte. */
export interface RepereSynchro {
  /** La dernière révision reçue du serveur ; 0 avant la première synchronisation. */
  curseur: number
  /** Change quand tout a été effacé depuis un appareil ; null avant la première synchronisation. */
  generation: number | null
}

/**
 * Un dépôt qui garde la file d'envoi vers le serveur (ADR-0006) : chaque écriture y note ce qui
 * a changé, la synchronisation l'envoie, puis enregistre ce que le serveur renvoie.
 */
export interface DepotSynchro extends Depot {
  /** Les éléments à envoyer, dans leur version actuelle : au plus `limite`. */
  aEnvoyer(limite: number): Promise<Ecriture>
  nombreAEnvoyer(): Promise<number>
  /** Le serveur a reçu ces versions : on les retire de la file, sauf si elles ont changé depuis. */
  envoyes(e: Ecriture): Promise<void>
  /**
   * Des versions venues du serveur. Chacune remplace celle de l'appareil si elle est au moins
   * aussi récente (à égalité, le serveur gagne), comme dans le cœur et l'API.
   */
  recevoir(e: Ecriture): Promise<void>
  lireRepere(): Promise<RepereSynchro>
  ecrireRepere(r: RepereSynchro): Promise<void>
  /** Efface tout l'appareil : données, file d'envoi, repère ; les catégories fixes reviennent. */
  toutEffacer(): Promise<void>
}

/** Remplace, dans chaque liste, les éléments écrits (même identifiant) et ajoute les nouveaux. */
export function appliquer(d: Donnees, e: Ecriture): Donnees {
  const fusion = <T extends { id: string }>(liste: T[], ecrits: T[] | undefined): T[] => {
    if (!ecrits?.length) return liste
    const parId = new Map(ecrits.map((x) => [x.id, x]))
    const remplaces = liste.map((x) => parId.get(x.id) ?? x)
    const connus = new Set(liste.map((x) => x.id))
    return [...remplaces, ...ecrits.filter((x) => !connus.has(x.id))]
  }
  return {
    categories: fusion(d.categories, e.categories),
    notes: fusion(d.notes, e.notes),
    budgets: fusion(d.budgets, e.budgets),
    lignes: fusion(d.lignes, e.lignes),
    dictionnaire: fusion(d.dictionnaire, e.dictionnaire),
  }
}

/** Un dépôt qui oublie tout en fermant l'onglet : données d'exemple (?demo) et tests. */
export function depotMemoire(initiales: Donnees): Depot {
  return {
    immediates: () => initiales,
    surveiller: () => () => {},
    ecrire: async () => {},
  }
}
