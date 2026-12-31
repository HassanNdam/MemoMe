/** Premier élément atteint au clavier : il saute le menu et mène droit au contenu de l'écran. */
export function LienEvitement() {
  return (
    <a
      href="#contenu"
      className="sr-only rounded-full bg-encre px-4 py-3 font-semibold text-fond focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
    >
      Aller au contenu
    </a>
  )
}
