import { describe, expect, it, vi } from 'vitest'
import { enTrainDEcrire, surveillerMisesAJour } from './mise-a-jour.ts'

/** Un navigateur inventé : ses service workers et sa page, pilotés par le test. */
function navigateur(controlee: boolean) {
  const sw = new EventTarget()
  const page = new EventTarget()
  const update = vi.fn(() => Promise.resolve())
  const conteneur = Object.assign(sw, {
    controller: controlee ? ({} as ServiceWorker) : null,
    getRegistration: vi.fn(() =>
      Promise.resolve({ update } as unknown as ServiceWorkerRegistration),
    ),
  }) as unknown as ServiceWorkerContainer
  const p = Object.assign(page, { visibilityState: 'visible' as DocumentVisibilityState })
  return { conteneur, page: p as unknown as Document, update, etat: p }
}

describe('les nouvelles versions de l’appli', () => {
  it('annonce une seule fois la nouvelle version qui prend la main', () => {
    const n = navigateur(true)
    const surNouvelleVersion = vi.fn()
    surveillerMisesAJour({ surNouvelleVersion, conteneur: n.conteneur, page: n.page })

    n.conteneur.dispatchEvent(new Event('controllerchange'))
    n.conteneur.dispatchEvent(new Event('controllerchange'))

    expect(surNouvelleVersion).toHaveBeenCalledOnce()
  })

  it('ne dit rien à la première visite, quand le service worker s’installe', () => {
    const n = navigateur(false)
    const surNouvelleVersion = vi.fn()
    surveillerMisesAJour({ surNouvelleVersion, conteneur: n.conteneur, page: n.page })

    n.conteneur.dispatchEvent(new Event('controllerchange'))
    expect(surNouvelleVersion).not.toHaveBeenCalled()
    // Une vraie mise à jour, plus tard dans la même visite : annoncée.
    n.conteneur.dispatchEvent(new Event('controllerchange'))
    expect(surNouvelleVersion).toHaveBeenCalledOnce()
  })

  it('cherche une nouvelle version quand l’appli revient au premier plan', async () => {
    const n = navigateur(true)
    const arreter = surveillerMisesAJour({
      surNouvelleVersion: () => {},
      conteneur: n.conteneur,
      page: n.page,
    })

    n.etat.visibilityState = 'hidden'
    n.page.dispatchEvent(new Event('visibilitychange'))
    n.etat.visibilityState = 'visible'
    n.page.dispatchEvent(new Event('visibilitychange'))
    await Promise.resolve()
    await Promise.resolve()
    expect(n.update).toHaveBeenCalledOnce()

    arreter()
    n.page.dispatchEvent(new Event('visibilitychange'))
    await Promise.resolve()
    expect(n.update).toHaveBeenCalledOnce()
  })

  it('sans service worker (tests, vieux navigateur), ne fait rien', () => {
    expect(() =>
      surveillerMisesAJour({ surNouvelleVersion: () => {}, conteneur: undefined })(),
    ).not.toThrow()
  })
})

it('sait quand quelque chose est en train de s’écrire', () => {
  const champ = (tagName: string, isContentEditable = false) =>
    ({ activeElement: { tagName, isContentEditable } }) as unknown as Document
  expect(enTrainDEcrire(champ('TEXTAREA'))).toBe(true)
  expect(enTrainDEcrire(champ('INPUT'))).toBe(true)
  expect(enTrainDEcrire(champ('DIV', true))).toBe(true)
  expect(enTrainDEcrire(champ('BUTTON'))).toBe(false)
  expect(enTrainDEcrire({ activeElement: null } as unknown as Document)).toBe(false)
})
