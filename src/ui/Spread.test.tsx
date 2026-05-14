import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Spread } from './Spread';

describe('<Spread />', () => {
  it('renders the Fleet page and Waters page', () => {
    render(<Spread />);
    expect(screen.getByRole('region', { name: /fleet page/i })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /waters page/i })).toBeInTheDocument();
  });

  it('renders a 10x10 grid for each page (200 cells total)', () => {
    render(<Spread />);
    // Each cell is a button-or-gridcell with data-testid="cell" for now;
    // we don't care which page a cell belongs to in this slice — just that
    // both boards exist at full size.
    const cells = screen.getAllByTestId('cell');
    expect(cells).toHaveLength(200);
  });
});
