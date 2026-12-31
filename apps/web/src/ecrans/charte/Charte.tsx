import { ajouterJours, creerNote, GROUPES_DEPENSES, momentDe, type Statut } from '@memome/core'
import { useState, type ReactNode } from 'react'
import { COULEURS_GROUPES } from '../../appli/couleurs.ts'
import { useDonnees } from '../../appli/donnees.ts'
import { Bouton, BoutonRond } from '../../ui/Bouton.tsx'
import { Champ, ChampCapture, ChampListe, Segment } from '../../ui/Champs.tsx'
import {
  BarreSegmentee,
  Barre,
  Chiffre,
  GrilleChiffres,
  Jauge,
  Kpi,
  NoteKpi,
} from '../../ui/Mesures.tsx'
import { Modale } from '../../ui/Modale.tsx'
import { Etiquette, Pastille, Puce, PuceCases, PuceEcheance } from '../../ui/Reperes.tsx'
import { Carte, Groupe, Nombre, Rang, TitreEcran } from '../../ui/Surfaces.tsx'
import { useToast } from '../../ui/toast.ts'
import { CarteNote } from '../notes/RangNote.tsx'

const NUANCES: [nom: string, jeton: string, usage: string][] = [
  ['Surligneur', '--accent', 'bouton principal'],
  ['Argent', '--argent', 'bouton Dépense'],
  ['Encre', '--encre', 'texte'],
  ['Papier', '--fond', 'fond'],
  ['Surface', '--surface', 'cartes'],
  ['Gris', '--gris', 'texte secondaire'],
  ['Trait', '--ligne', 'séparateurs'],
  ['Retard', '--erreur', 'toujours avec une icône'],
  ['Fait', '--succes', 'toujours avec une icône'],
  ['Info', '--info', 'À faire, objectifs'],
]

function Bloc({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <section className="grid gap-3.5">
      <h2 className="text-2xl leading-tight font-bold">{titre}</h2>
      {children}
    </section>
  )
}

const Rangee = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-wrap items-center gap-2.5">{children}</div>
)

/** La charte en vrais composants, pour les relire en clair et en sombre. Écran de développement seulement. */
export function Charte() {
  const d = useDonnees()
  const toast = useToast()
  const [modale, setModale] = useState(false)
  const [statut, setStatut] = useState<Statut>('encours')
  const exemple = {
    ...creerNote(
      {
        id: 'exemple',
        titre: 'Repeindre la chambre',
        texte: 'Deux couches, blanc cassé.',
        cases: [
          { texte: 'Choisir la couleur', faite: true },
          { texte: 'Poncer', faite: false },
        ],
        echeance: ajouterJours(d.aujourdhui, 3),
        objectif: true,
      },
      momentDe(),
    ),
    statut,
  }

  return (
    <>
      <TitreEcran
        titre="Charte de l’interface"
        sousTitre="Sobre comme une appli de notes : fond papier, encre presque noire, un jaune surligneur pour l’action principale."
      />
      <Bloc titre="Couleurs">
        <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3">
          {NUANCES.map(([nom, jeton, usage]) => (
            <div
              key={jeton}
              className="overflow-hidden rounded-grand border border-ligne bg-surface"
            >
              <i className="block h-[72px]" style={{ background: `var(${jeton})` }} />
              <div className="grid px-3 py-2.5 text-sm">
                <b>{nom}</b>
                <code className="text-gris">{jeton}</code>
                <span className="text-gris">{usage}</span>
              </div>
            </div>
          ))}
        </div>
      </Bloc>
      <Bloc titre="Groupes de dépenses">
        <Rangee>
          {GROUPES_DEPENSES.map((g, i) => (
            <Puce key={g}>
              <Pastille couleur={COULEURS_GROUPES[i]} />
              {g}
            </Puce>
          ))}
        </Rangee>
      </Bloc>
      <Bloc titre="Texte">
        <Carte className="grid gap-2.5">
          <p className="font-titre text-[2.3rem] leading-[1.1] font-bold">Titre d’écran, 37 px</p>
          <p className="font-titre text-xl font-bold">Titre de section, 20 px</p>
          <p>Texte de note, 18 px. Une phrase courte, au présent.</p>
          <p className="text-petit text-gris">Texte secondaire, 14,5 px : dates, catégories.</p>
        </Carte>
      </Bloc>
      <Bloc titre="Boutons">
        <Rangee>
          <Bouton>Importer mes notes</Bouton>
          <Bouton variante="argent" icone="euro">
            Dépense
          </Bouton>
          <Bouton variante="secondaire" icone="copier">
            Copier une sauvegarde
          </Bouton>
          <Bouton variante="texte">Fermer</Bouton>
          <Bouton variante="danger" icone="corbeille">
            Tout effacer
          </Bouton>
          <Bouton taille="petit" icone="plus">
            Petit
          </Bouton>
          <BoutonRond icone="reglages" etiquette="Bouton rond" />
          <Bouton variante="secondaire" taille="petit" onClick={() => setModale(true)}>
            Ouvrir une fenêtre
          </Bouton>
          <Bouton variante="secondaire" taille="petit" onClick={() => toast('Note supprimée')}>
            Montrer un message
          </Bouton>
        </Rangee>
      </Bloc>
      <Bloc titre="Repères">
        <Rangee>
          <PuceEcheance
            echeance={ajouterJours(d.aujourdhui, -4)}
            aujourdhui={d.aujourdhui}
            statut="afaire"
          />
          <PuceEcheance echeance={d.aujourdhui} aujourdhui={d.aujourdhui} statut="afaire" />
          <PuceEcheance
            echeance={ajouterJours(d.aujourdhui, 3)}
            aujourdhui={d.aujourdhui}
            statut="afaire"
          />
          <PuceEcheance
            echeance={ajouterJours(d.aujourdhui, 60)}
            aujourdhui={d.aujourdhui}
            statut="afaire"
          />
          <PuceCases note={{ ...exemple, cases: [{ texte: 'a', faite: true }] }} />
          <PuceCases note={exemple} />
        </Rangee>
        <Rangee>
          <Etiquette statut="afaire" />
          <Etiquette statut="encours" />
          <Etiquette statut="fait" />
          <Etiquette statut="archive" />
        </Rangee>
      </Bloc>
      <Bloc titre="Champs">
        <ChampCapture
          placeholder="Noter quelque chose…"
          aria-label="Noter quelque chose"
          aide="L’aide sous le champ."
        />
        <div className="grid gap-2.5 tablette:grid-cols-2">
          <Champ libelle="Échéance" type="date" />
          <ChampListe libelle="Catégorie">
            <option>Famille</option>
            <option>Perso & maison</option>
          </ChampListe>
        </div>
        <Rangee>
          <Segment<Statut>
            etiquette="Statut"
            style="statut"
            valeur={statut}
            onChange={setStatut}
            options={[
              { valeur: 'afaire', texte: 'À faire' },
              { valeur: 'encours', texte: 'En cours' },
              { valeur: 'fait', texte: 'Fait' },
            ]}
          />
          <Segment
            etiquette="Affichage"
            valeur="liste"
            onChange={() => {}}
            options={[
              { valeur: 'liste', texte: 'Liste', icone: 'liste' },
              { valeur: 'tableau', texte: 'Tableau', icone: 'colonnes' },
            ]}
          />
          <Segment
            etiquette="Type de ligne"
            style="pilule"
            valeur=""
            onChange={() => {}}
            options={[
              { valeur: '', texte: 'Auto' },
              { valeur: 'd', texte: 'Dépense' },
            ]}
          />
        </Rangee>
      </Bloc>
      <Bloc titre="Indicateurs et mesures">
        <div className="grid grid-cols-2 gap-2.5 ordi:grid-cols-4">
          <Kpi libelle="Dépensé" valeur="1 240 €" ton="vert" vers="/charte">
            <Jauge valeur={1240} total={1900} ton="succes" />
            <NoteKpi ton="positif" icone="ok">
              Il reste 660 € sur 1 900 €
            </NoteKpi>
          </Kpi>
          <Kpi libelle="Projets en cours" valeur="4" vers="/charte">
            <BarreSegmentee
              libelle="3 à faire, 4 en cours, 2 faits"
              segments={[
                { valeur: 3, classe: 'bg-info' },
                { valeur: 4, classe: 'bg-accent' },
                { valeur: 2, classe: 'bg-succes' },
              ]}
            />
          </Kpi>
          <Kpi libelle="En retard" valeur="2" ton="rouge" vers="/charte">
            <NoteKpi ton="negatif" icone="alerte">
              Changer de contrat
            </NoteKpi>
          </Kpi>
          <Kpi libelle="Objectifs faits" valeur="1 sur 3" ton="bleu" vers="/charte">
            <Jauge valeur={1} total={3} ton="info" />
          </Kpi>
        </div>
        <GrilleChiffres>
          <Chiffre libelle="Entrées" valeur="2 400 €" />
          <Chiffre libelle="Dépenses" valeur="1 980 €" />
          <Chiffre libelle="Épargne" valeur="300 €" />
          <Chiffre libelle="Reste" valeur="−80 €" negatif />
        </GrilleChiffres>
        <Carte className="grid gap-3">
          <Barre valeur={40} total={100} />
          <Barre valeur={120} total={100} />
          <Barre valeur={60} total={100} couleur="var(--g2)" />
        </Carte>
      </Bloc>
      <Bloc titre="Rangées et cartes">
        <div className="grid gap-4 tablette:grid-cols-2">
          <Groupe>
            <Rang
              vers="/charte"
              debut={<Pastille couleur="#B0567A" />}
              titre="Famille"
              fin={<Nombre>3</Nombre>}
              chevron
            />
            <Rang
              vers="/charte"
              choisi
              titre="Rangée choisie"
              detail="Sur ordinateur, la note ouverte à côté"
            />
            <Rang
              titre="Rangée simple"
              detail="Un détail trop long pour tenir sur une ligne est coupé proprement"
            />
          </Groupe>
          <CarteNote note={exemple} />
        </div>
      </Bloc>
      <Bloc titre="Règles">
        <ul className="grid max-w-[75ch] list-disc gap-2 pl-5">
          <li>
            Une action principale par écran, en jaune surligneur ; le vert argent pour la dépense.
          </li>
          <li>
            Aucun surtitre en capitales, aucune icône décorative : les icônes servent à naviguer ou
            à signaler.
          </li>
          <li>Le rouge et le vert vont toujours avec une icône (retard, fait).</li>
          <li>Texte de note à 18 px, zones à toucher de 44 px au moins.</li>
          <li>Tout s’enregistre seul pendant la frappe : pas de bouton Enregistrer.</li>
        </ul>
      </Bloc>
      <Modale
        titre="Supprimer cette note ?"
        ouverte={modale}
        onFermer={() => setModale(false)}
        actions={
          <>
            <Bouton variante="secondaire" taille="petit" onClick={() => setModale(false)}>
              Annuler
            </Bouton>
            <Bouton variante="danger" taille="petit" onClick={() => setModale(false)}>
              Supprimer
            </Bouton>
          </>
        }
      >
        <p className="text-base text-gris">
          « Repeindre la chambre » sera supprimée de tous tes appareils.
        </p>
      </Modale>
    </>
  )
}
