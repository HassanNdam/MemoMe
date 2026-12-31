import { useState } from 'react'
import { Link } from 'react-router'
import { A } from '../../appli/adresses.ts'
import { useBientot } from '../../appli/bientot.ts'
import { useDonnees } from '../../appli/donnees.ts'
import { useTheme, type Theme } from '../../appli/theme.ts'
import { Bouton } from '../../ui/Bouton.tsx'
import { classesBouton } from '../../ui/classes-bouton.ts'
import { Modale } from '../../ui/Modale.tsx'
import { Carte, Groupe, Nombre, Rang, Section, TitreEcran } from '../../ui/Surfaces.tsx'

const THEMES: { valeur: Theme; texte: string }[] = [
  { valeur: 'light', texte: 'Clair' },
  { valeur: 'dark', texte: 'Sombre' },
  { valeur: 'auto', texte: 'Comme l’appareil' },
]

export function Reglages() {
  const d = useDonnees()
  const bientot = useBientot()
  const theme = useTheme()
  const [effacer, setEffacer] = useState(false)
  const notes = d.notes.filter((n) => !n.supprimeLe).length
  const jetees = d.notes.length - notes

  return (
    <>
      <TitreEcran titre="Réglages" />
      <Section titre="Apparence">
        <Carte className="grid gap-3.5">
          <div role="group" aria-label="Thème" className="flex flex-wrap items-center gap-2.5">
            {THEMES.map((t) => (
              <Bouton
                key={t.valeur}
                taille="petit"
                variante={theme.choisi === t.valeur ? 'principal' : 'secondaire'}
                aria-pressed={theme.choisi === t.valeur}
                onClick={() => theme.choisir(t.valeur)}
              >
                {t.texte}
              </Bouton>
            ))}
          </div>
          <p className="text-base text-gris">
            {theme.choisi === 'auto'
              ? `MemoMe suit ton appareil : ${theme.affiche === 'dark' ? 'sombre' : 'clair'} en ce moment.`
              : 'Ce choix vaut pour cet appareil.'}
          </p>
        </Carte>
      </Section>
      <Section titre="Tes données">
        <Carte className="grid gap-3.5">
          <p className="text-base">
            {notes} notes, {d.budgets.length} budgets, {d.lignes.length} lignes de budget.
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <Bouton
              variante="secondaire"
              taille="petit"
              icone="copier"
              onClick={() => bientot('Copier une sauvegarde', 5)}
            >
              Copier une sauvegarde
            </Bouton>
            <Bouton
              variante="secondaire"
              taille="petit"
              onClick={() => bientot('Importer une sauvegarde', 6)}
            >
              Importer une sauvegarde
            </Bouton>
            <Link to={A.importer()} className={classesBouton('secondaire', 'petit')}>
              Importer mes notes du prototype
            </Link>
            <Link to={A.importer('archives')} className={classesBouton('secondaire', 'petit')}>
              Importer les archives
            </Link>
          </div>
          <p className="text-base text-gris">
            La sauvegarde est un fichier JSON : garde-le sur iCloud Drive ou Google Drive.
          </p>
        </Carte>
      </Section>
      <Section titre="Corbeille">
        <Groupe>
          <Rang
            vers={A.corbeille}
            titre="Notes supprimées"
            detail="Gardées 30 jours, puis effacées"
            fin={<Nombre>{jetees}</Nombre>}
            chevron
          />
        </Groupe>
      </Section>
      <Section titre="Sauvegardes automatiques">
        <Carte className="grid gap-2 text-base">
          <p>
            Chaque nuit, une sauvegarde chiffrée sur ton serveur et dans Google Drive ; chaque soir,
            une copie dans iCloud Drive grâce à l’appli Raccourcis de l’iPhone. Elles arrivent au
            sprint 6.
          </p>
        </Carte>
      </Section>
      <Section titre="Données d’exemple">
        <Carte className="grid gap-3 text-base">
          <p className="text-gris">
            Des notes et des dépenses inventées, pour voir les écrans remplis. Elles ne sont
            enregistrées nulle part.
          </p>
          <div>
            {/* Un vrai rechargement : les données sont lues au démarrage. */}
            <a
              href={d.demo ? '/reglages?demo=0' : '/reglages?demo'}
              className={classesBouton('secondaire', 'petit')}
            >
              {d.demo ? 'Masquer les exemples' : 'Afficher les exemples'}
            </a>
          </div>
        </Carte>
      </Section>
      <section aria-label="Tout effacer">
        <Carte className="flex flex-wrap items-center gap-3">
          <span className="min-w-[200px] flex-1">Effacer toutes les notes et les budgets</span>
          <Bouton
            variante="danger"
            taille="petit"
            icone="corbeille"
            onClick={() => setEffacer(true)}
          >
            Tout effacer
          </Bouton>
        </Carte>
      </section>
      <Modale
        titre="Tout effacer ?"
        ouverte={effacer}
        onFermer={() => setEffacer(false)}
        actions={
          <>
            <Bouton variante="secondaire" taille="petit" onClick={() => setEffacer(false)}>
              Annuler
            </Bouton>
            <Bouton
              variante="danger"
              taille="petit"
              onClick={() => {
                setEffacer(false)
                bientot('Tout effacer', 5)
              }}
            >
              Tout effacer
            </Bouton>
          </>
        }
      >
        <p className="text-base text-gris">
          Toutes les notes et tous les budgets seront supprimés de tous tes appareils. Copie une
          sauvegarde avant si tu veux pouvoir revenir en arrière.
        </p>
      </Modale>
    </>
  )
}
