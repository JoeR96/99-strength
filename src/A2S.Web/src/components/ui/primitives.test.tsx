import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

import { ListGroup, ListRow } from './list-group';
import { NumberStepper } from './number-stepper';
import { ProgressBar } from './progress-bar';
import { SegmentedControl } from './segmented-control';

describe('ListGroup', () => {
  it('names the list by its label and renders link, button and static rows', () => {
    const onClick = vi.fn();
    render(
      <MemoryRouter>
        <ListGroup label="Training">
          <ListRow label="Units" value="kg" to="/settings/units" />
          <ListRow label="Sign out" onClick={onClick} destructive />
          <ListRow label="Version" value="1.0" />
        </ListGroup>
      </MemoryRouter>,
    );
    expect(screen.getByRole('region', { name: 'Training' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Units/ })).toHaveAttribute('href', '/settings/units');
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(onClick).toHaveBeenCalled();
    expect(screen.getByText('Version')).toBeInTheDocument();
  });
});

describe('SegmentedControl', () => {
  it('marks the selected option and reports a change', () => {
    const onChange = vi.fn();
    render(<SegmentedControl label="Range" value="3m" onChange={onChange} options={[{ value: '1m', label: '1M' }, { value: '3m', label: '3M' }]} />);
    expect(screen.getByRole('radio', { name: '3M' })).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getByRole('radio', { name: '1M' }));
    expect(onChange).toHaveBeenCalledWith('1m');
  });
});

describe('NumberStepper', () => {
  it('steps within its bounds', () => {
    const onChange = vi.fn();
    const { rerender } = render(<NumberStepper label="reps" value={0} onChange={onChange} />);
    expect(screen.getByRole('button', { name: 'Decrease reps' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Increase reps' }));
    expect(onChange).toHaveBeenCalledWith(1);
    rerender(<NumberStepper label="reps" value={5} max={5} onChange={onChange} />);
    expect(screen.getByRole('button', { name: 'Increase reps' })).toBeDisabled();
  });
});

describe('ProgressBar', () => {
  it('exposes its value and clamps the fill', () => {
    render(<ProgressBar label="Sets done" value={12} max={8} />);
    const bar = screen.getByRole('progressbar', { name: 'Sets done' });
    expect(bar).toHaveAttribute('aria-valuenow', '12');
    expect((bar.firstChild as HTMLElement).style.width).toBe('100%');
  });
});
