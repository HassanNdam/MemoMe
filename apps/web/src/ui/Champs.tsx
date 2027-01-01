import {
  useId,
  useLayoutEffect,
  useRef,
  type InputHTMLAttributes,
  type ReactNode,
  type Ref,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react'
import { Icone, type NomIcone } from './Icone.tsx'
import { cx } from './cx.ts'

export const CLASSES_ENTREE =
  'h-[50px] w-full min-w-0 rounded-moyen border-[1.5px] border-ligne-forte bg-surface px-3.5 text-rang font-medium text-encre focus:border-encre'

/** Un champ avec son libellé au-dessus, et son erreur dessous (rouge, avec une icône). */
export function Champ({
  libelle,
  compact = false,
  erreur,
  className,
  ref,
  ...reste
}: {
  libelle: string
  compact?: boolean
  erreur?: string | null
  ref?: Ref<HTMLInputElement>
} & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId()
  return (
    <div className={cx('grid gap-1.5', className)}>
      <label htmlFor={id} className="text-sm leading-tight font-semibold text-gris">
        {libelle}
      </label>
      <input
        ref={ref}
        id={id}
        aria-invalid={erreur ? true : undefined}
        aria-describedby={erreur ? `${id}-erreur` : undefined}
        className={cx(
          CLASSES_ENTREE,
          compact && 'h-11! text-base!',
          erreur && 'border-erreur! focus:border-erreur!',
        )}
        {...reste}
      />
      {erreur && (
        <small id={`${id}-erreur`} className="flex items-start gap-1.5 text-sm text-erreur">
          <Icone nom="alerte" className="mt-px size-[15px] flex-none" />
          {erreur}
        </small>
      )}
    </div>
  )
}

export function ChampListe({
  libelle,
  compact = false,
  className,
  children,
  ...reste
}: { libelle: string; compact?: boolean } & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId()
  return (
    <div className={cx('grid gap-1.5', className)}>
      <label htmlFor={id} className="text-sm leading-tight font-semibold text-gris">
        {libelle}
      </label>
      <select id={id} className={cx(CLASSES_ENTREE, compact && 'h-11! text-base!')} {...reste}>
        {children}
      </select>
    </div>
  )
}

const TAILLE_AUTO_NATIVE =
  typeof CSS !== 'undefined' && typeof CSS.supports === 'function'
    ? CSS.supports('field-sizing', 'content')
    : false

/**
 * Zone de texte qui grandit avec ce qu'on tape. Le navigateur s'en charge (field-sizing) ;
 * sinon (anciens Safari), on ajuste la hauteur à la main.
 */
export function ZoneTexte({
  className,
  value,
  ref: refExterne,
  ...reste
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { ref?: Ref<HTMLTextAreaElement> }) {
  const ref = useRef<HTMLTextAreaElement | null>(null)
  useLayoutEffect(() => {
    const t = ref.current
    if (TAILLE_AUTO_NATIVE || !t) return
    t.style.height = 'auto'
    t.style.height = `${t.scrollHeight}px`
  }, [value])
  return (
    <textarea
      ref={(el) => {
        ref.current = el
        if (typeof refExterne === 'function') refExterne(el)
        else if (refExterne) refExterne.current = el
      }}
      value={value}
      className={cx('field-sizing-content resize-none', className)}
      {...reste}
    />
  )
}

/** Le grand champ « Noter quelque chose… » de l'accueil, avec son aide dessous. */
export function ChampCapture({
  aide,
  ...reste
}: { aide: ReactNode } & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId()
  return (
    <div className="grid gap-1.5">
      <ZoneTexte
        rows={1}
        enterKeyHint="done"
        aria-describedby={`${id}-aide`}
        className="max-h-40 min-h-[54px] w-full rounded-grand border-[1.5px] border-ligne-forte bg-surface px-4 py-3.5 text-note leading-[1.4] font-medium text-encre focus:border-encre"
        {...reste}
      />
      <small id={`${id}-aide`} className="pl-1 text-sm text-gris">
        {aide}
      </small>
    </div>
  )
}

export interface OptionSegment<V extends string> {
  valeur: V
  texte: string
  icone?: NomIcone
}

/**
 * Choix exclusif en pilules (Liste ou Tableau, À faire / En cours / Fait…).
 * Chaque bouton dit s'il est enfoncé (aria-pressed) : le lecteur d'écran l'annonce.
 */
export function Segment<V extends string>({
  options,
  valeur,
  onChange,
  etiquette,
  style = 'vue',
}: {
  options: readonly OptionSegment<V>[]
  valeur: V
  onChange: (v: V) => void
  etiquette: string
  /** vue : Liste / Tableau ; statut : les étiquettes en couleur une fois choisies ; pilule : la saisie d'un mois. */
  style?: 'vue' | 'statut' | 'pilule'
}) {
  const conteneur = {
    vue: 'inline-flex rounded-full border border-ligne bg-surface p-[3px]',
    statut: 'inline-flex flex-wrap rounded-full border border-ligne bg-surface-2 p-[3px]',
    pilule: 'flex flex-wrap items-center gap-1.5',
  }[style]
  return (
    <div role="group" aria-label={etiquette} className={conteneur}>
      {options.map((o) => {
        const enfonce = o.valeur === valeur
        return (
          <button
            key={o.valeur}
            type="button"
            aria-pressed={enfonce}
            onClick={() => onChange(o.valeur)}
            className={cx(
              'zone-tactile inline-flex items-center gap-1.5 rounded-full px-3 text-sm leading-none font-semibold',
              style === 'vue' && 'h-9',
              style !== 'vue' && 'h-[34px]',
              style === 'pilule' && 'border border-ligne',
              !enfonce && 'text-gris',
              enfonce && style === 'vue' && 'bg-surface-2 text-encre ring-1 ring-ligne ring-inset',
              enfonce && style === 'pilule' && 'border-encre bg-encre text-fond',
              enfonce && style === 'statut' && CLASSES_STATUT[o.valeur],
              enfonce &&
                style === 'statut' &&
                !(o.valeur in CLASSES_STATUT) &&
                'bg-surface text-encre ring-1 ring-ligne-forte ring-inset',
            )}
          >
            {o.icone && <Icone nom={o.icone} className="size-[18px]" />}
            {o.texte}
          </button>
        )
      })}
    </div>
  )
}

const CLASSES_STATUT: Record<string, string> = {
  afaire: 'bg-info-pale text-info',
  encours: 'bg-accent-pale text-accent-texte',
  fait: 'bg-succes-pale text-succes',
}

/** Case à cocher de 22 px, dans une ligne de 44 px. */
export function CaseACocher({
  libelle,
  className,
  ...reste
}: { libelle: ReactNode } & Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  return (
    <label className={cx('flex min-h-11 items-center gap-2.5', className)}>
      <input type="checkbox" className="m-0 size-[22px] flex-none accent-encre" {...reste} />
      <span>{libelle}</span>
    </label>
  )
}
