import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App.tsx'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('Bonjour MemoMe', () => {
  it("affiche l'état de l'API et de la base", async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        json: () => Promise.resolve({ status: 'ok', version: 'v0.1.0', database: 'ok' }),
      }),
    )
    render(<App />)

    expect(screen.getByRole('heading', { name: 'Bonjour MemoMe' })).toBeTruthy()
    expect(await screen.findByText('En ligne · v0.1.0')).toBeTruthy()
    expect(screen.getByText('Connectée')).toBeTruthy()
    expect(screen.getByText('1 € = 655,957 FCFA')).toBeTruthy()
  })

  it('signale une API injoignable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    render(<App />)

    expect(await screen.findByText('Injoignable')).toBeTruthy()
  })
})
