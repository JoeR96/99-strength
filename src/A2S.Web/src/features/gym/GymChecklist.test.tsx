import { describe, it, expect, vi } from 'vitest';
import { useState } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { render as rtlRender, screen, fireEvent, within } from '@testing-library/react';
import type { ReactElement } from 'react';
import { GymChecklist } from './GymChecklist';
import { cardioGymSession, freshGymSession, midGymSession } from './gymFixtures';
import { allDrillsDone, editSet, tickDrill, toggleSet, updateFinisher, type GymSessionState } from './gymSession';

const render = (ui: ReactElement) => rtlRender(ui, { wrapper: MemoryRouter });
const rest = { remaining: 0, total: 0, running: false, onAdjust: vi.fn(), onSkip: vi.fn() };

function Harness({ initial, onFinish, onRest }: { initial: GymSessionState; onFinish: (s: GymSessionState) => void; onRest?: () => void }) {
  const [state, setState] = useState(initial);
  return (
    <GymChecklist
      state={state}
      rest={rest}
      online
      finishing={false}
      onTickDrill={(i) => setState((s) => tickDrill(s, i))}
      onAllDrillsDone={() => setState(allDrillsDone)}
      onToggleSet={(l, s, reps) => {
        onRest?.();
        setState((st) => toggleSet(st, l, s, reps));
      }}
      onEditSet={(l, s, c) => setState((st) => editSet(st, l, s, c))}
      onFinisherChange={(c) => setState((s) => updateFinisher(s, c))}
      onFinish={() => onFinish(state)}
    />
  );
}

describe('GymChecklist', () => {
  it('ticks the warm-up with All done and confirms a set with one tap', () => {
    const onRest = vi.fn();
    render(<Harness initial={freshGymSession()} onFinish={vi.fn()} onRest={onRest} />);

    fireEvent.click(screen.getByTestId('warm-up-all-done'));
    fireEvent.click(screen.getByTestId('set-0-0'));

    expect(screen.getByTestId('open-warm-up')).toHaveTextContent('2 of 2 drills done');
    expect(screen.getByTestId('set-0-0')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('gym-progress')).toHaveTextContent('1 of 8 sets done');
    expect(onRest).toHaveBeenCalledTimes(1);
  });

  it('asks for reps on the AMRAP set and records them', () => {
    render(<Harness initial={midGymSession()} onFinish={vi.fn()} />);

    fireEvent.click(screen.getByTestId('set-0-4'));
    const dialog = screen.getByRole('dialog');
    for (let i = 0; i < 4; i++) fireEvent.click(within(dialog).getByRole('button', { name: 'Increase reps' }));
    expect(within(dialog).getByTestId('amrap-verdict')).toHaveTextContent('4 over target. Bench Press goes up.');
    fireEvent.click(within(dialog).getByTestId('amrap-save'));

    expect(screen.getByTestId('set-0-4')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('set-0-4')).toHaveAccessibleName(/75 kg × 9/);
  });

  it('confirms before finishing early and lists what is left out', () => {
    const onFinish = vi.fn();
    render(<Harness initial={midGymSession()} onFinish={onFinish} />);

    fireEvent.click(screen.getByTestId('gym-finish-early'));
    const dialog = screen.getByRole('dialog');

    expect(within(dialog).getByText('Seal Row (Barbell)')).toBeInTheDocument();
    expect(onFinish).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByTestId('confirm-finish-early'));
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it('cannot finish before a set is ticked', () => {
    render(<Harness initial={freshGymSession()} onFinish={vi.fn()} />);

    expect(screen.getByTestId('gym-finish-early')).toBeDisabled();
  });

  it('offers Finish once everything is logged, including the finisher', () => {
    let state = allDrillsDone(freshGymSession());
    state.lifts.forEach((lift, li) => lift.sets.forEach((_, si) => (state = toggleSet(state, li, si))));
    render(<Harness initial={state} onFinish={vi.fn()} />);

    expect(screen.queryByTestId('gym-finish')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Minutes'), { target: { value: '10' } });
    fireEvent.click(screen.getByRole('button', { name: /Solid/ }));

    expect(screen.getByTestId('gym-finish')).toBeEnabled();
  });

  it('lists the cardio exercises after the last lift block', () => {
    render(<Harness initial={cardioGymSession()} onFinish={vi.fn()} />);

    const stairs = screen.getByTestId('open-cardio-0');
    const walk = screen.getByTestId('open-cardio-1');
    const lastLift = screen.getByTestId('open-lift-5');

    expect(lastLift.compareDocumentPosition(stairs) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(stairs.compareDocumentPosition(walk) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByTestId('gym-progress')).toHaveTextContent('0 of 16 sets done');
  });

  it('opens one section at a time and moves on when a lift is finished', () => {
    render(<Harness initial={midGymSession()} onFinish={vi.fn()} />);

    expect(screen.getByTestId('gym-lift-0')).toBeInTheDocument();
    expect(screen.getByTestId('open-lift-1')).toHaveTextContent('3 × 10 · 40 kg');
    fireEvent.click(screen.getByTestId('open-lift-1'));
    expect(screen.getByTestId('gym-lift-1')).toBeInTheDocument();
    expect(screen.queryByTestId('gym-lift-0')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('open-lift-0'));
    fireEvent.click(screen.getByTestId('set-0-2'));
    fireEvent.click(screen.getByTestId('set-0-3'));
    fireEvent.click(screen.getByTestId('set-0-4'));
    fireEvent.click(screen.getByTestId('amrap-save'));
    expect(screen.getByTestId('gym-lift-1')).toBeInTheDocument();
  });

  it('skips the warm-up once a lift is opened and started', () => {
    render(<Harness initial={freshGymSession()} onFinish={vi.fn()} />);

    fireEvent.click(screen.getByTestId('open-lift-0'));
    fireEvent.click(screen.getByTestId('set-0-0'));

    expect(screen.getByTestId('gym-lift-0')).toBeInTheDocument();
    expect(screen.getByTestId('gym-finish-early')).toBeEnabled();
  });

  it('changes today\'s numbers from the row', () => {
    render(<Harness initial={midGymSession()} onFinish={vi.fn()} />);

    fireEvent.click(screen.getByTestId('set-0-2-edit'));
    fireEvent.change(screen.getByLabelText('Weight (kg)'), { target: { value: '72.5' } });

    expect(screen.getByTestId('set-0-2')).toHaveAccessibleName('Set 3: 72.5 kg × 5');
    expect(screen.getByTestId('set-0-3')).toHaveAccessibleName('Set 4: 75 kg × 5');
  });
});
