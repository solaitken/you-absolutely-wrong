import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { AppHeader } from './AppHeader'

describe('AppHeader', () => {
  it('renders the product title and subline', () => {
    render(<AppHeader onClear={vi.fn()} />)

    expect(screen.getByRole('heading', { name: 'You Are Absolutely Wrong' })).toBeInTheDocument()
    expect(screen.getByText('Round 1: Disagree!')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Clear conversation' })).toHaveAttribute(
      'title',
      'Erase the evidence',
    )
  })
})
