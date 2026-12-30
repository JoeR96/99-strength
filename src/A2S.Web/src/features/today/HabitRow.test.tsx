import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { CounterRow } from './HabitRow';
import { WeighInSheet } from './WeighInSheet';
import { habitsTodayFixture, WATER_ID } from '@/mocks/fixtures/habits';

const water = { ...habitsTodayFixture('2026-11-09').habits.find((h) => h.id === WATER_ID)!, value: 3 };

describe('CounterRow', () => {
  it('adds one with + and corrects the number from the name', () => {
    const onTap = vi.fn();
    const onSet = vi.fn();
    render(<CounterRow habit={water} onTap={onTap} onSet={onSet} />);

    fireEvent.click(screen.getByRole('button', { name: 'Add one Water' }));
    expect(onTap).toHaveBeenCalledWith(WATER_ID, 1);

    fireEvent.click(screen.getByRole('button', { name: /^Water/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Decrease Water' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSet).toHaveBeenCalledWith(WATER_ID, 2);
  });
});

describe('WeighInSheet', () => {
  it('saves a comma decimal and refuses nonsense', () => {
    const onSave = vi.fn();
    render(<WeighInSheet valueKg={null} onSave={onSave} onClose={vi.fn()} />);
    const input = screen.getByLabelText('Weight today (kg)');

    fireEvent.change(input, { target: { value: 'abc' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByRole('alert')).toBeInTheDocument();

    fireEvent.change(input, { target: { value: '94,6' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).toHaveBeenCalledWith(94.6);
  });
});
