import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { MemoryRouter } from 'react-router-dom';
import { Link2, Ruler, Timer } from 'lucide-react';

import { Badge } from './badge';
import { ListGroup, ListRow } from './list-group';
import { NumberStepper } from './number-stepper';
import { ProgressBar } from './progress-bar';
import { SegmentedControl } from './segmented-control';
import { StatTile } from './stat-tile';

/** The shared building blocks of the redesigned screens, shown together on a phone-width column. */
const meta = {
  title: 'UI/Primitives',
  parameters: { layout: 'padded' },
  decorators: [(Story) => <MemoryRouter><div className="mx-auto max-w-sm space-y-6">{Story()}</div></MemoryRouter>],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const GroupedList: Story = {
  render: () => (
    <>
      <ListGroup label="Training">
        <ListRow icon={<Ruler />} label="Units" value="kg" to="/settings" />
        <ListRow icon={<Timer />} label="Default rest" value="Auto" to="/settings" />
      </ListGroup>
      <ListGroup label="Connections">
        <ListRow icon={<Link2 />} label="Hevy" value={<Badge variant="secondary">Connected</Badge>} />
      </ListGroup>
      <ListGroup>
        <ListRow label="Sign out" onClick={() => {}} destructive />
      </ListGroup>
    </>
  ),
};

function SegmentDemo() {
  const [range, setRange] = useState<'1m' | '3m' | '6m' | '1y'>('3m');
  return (
    <SegmentedControl
      label="Time range"
      value={range}
      onChange={setRange}
      options={[{ value: '1m', label: '1M' }, { value: '3m', label: '3M' }, { value: '6m', label: '6M' }, { value: '1y', label: '1Y' }]}
    />
  );
}
export const Segmented: Story = { render: () => <SegmentDemo /> };

export const Stats: Story = {
  render: () => (
    <div className="grid grid-cols-3 gap-2">
      <StatTile value="54m" label="Duration" />
      <StatTile value="4,350" label="kg volume" />
      <StatTile value="8" label="Sets" />
    </div>
  ),
};

function StepperDemo() {
  const [reps, setReps] = useState(9);
  return <NumberStepper label="reps" value={reps} onChange={setReps} />;
}
export const Stepper: Story = { render: () => <StepperDemo /> };

export const Progress: Story = { render: () => <ProgressBar label="Sets done" value={3} max={8} /> };
