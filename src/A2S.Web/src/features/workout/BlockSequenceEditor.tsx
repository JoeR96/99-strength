import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { useUpdateBlockSequence } from "@/hooks/useWorkouts";
import type { WorkoutDto } from "@/types/workout";
import { getBlockColor } from "@/lib/blockColors";
import toast from "react-hot-toast";

interface BlockSequenceEditorProps {
  workout: WorkoutDto;
  onClose: () => void;
}

const BLOCK_LABELS: Record<number, string> = {
  1: "Block 1 (75-90%)",
  2: "Block 2 (85-95%)",
  3: "Block 3 (90-105%)",
};

/**
 * Inline style for a block chip: tinted background + the block's identity colour as
 * text/border. Uses the shared block palette (lib/blockColors) so it renders identically
 * across themes — replaces the old Tailwind `dark:` class map, which only changed on OSRS.
 */
function blockChipStyle(blockType: number): React.CSSProperties {
  const color = getBlockColor(blockType);
  return {
    backgroundColor: `color-mix(in srgb, ${color} 18%, transparent)`,
    color,
    borderColor: `color-mix(in srgb, ${color} 45%, transparent)`,
  };
}

export function BlockSequenceEditor({ workout, onClose }: BlockSequenceEditorProps) {
  const currentSequence = workout.blockSequence ?? [1, 2, 3];
  const [sequence, setSequence] = useState<number[]>([...currentSequence]);
  const updateBlockSequence = useUpdateBlockSequence();

  const currentBlockIndex = Math.floor((workout.currentWeek - 1) / 7);
  const minBlocks = currentBlockIndex + 1; // Can't shorten past current position
  const maxBlocks = 10;

  const handleAddBlock = (blockType: number) => {
    if (sequence.length >= maxBlocks) {
      toast.error(`Maximum ${maxBlocks} blocks (${maxBlocks * 7} weeks)`);
      return;
    }
    setSequence([...sequence, blockType]);
  };

  const handleRemoveBlock = (index: number) => {
    if (index < minBlocks) {
      toast.error("Cannot remove a block that has already been started");
      return;
    }
    if (sequence.length <= 1) {
      toast.error("Must have at least one block");
      return;
    }
    setSequence(sequence.filter((_, i) => i !== index));
  };

  const handleSave = async () => {
    try {
      await updateBlockSequence.mutateAsync({
        workoutId: workout.id,
        blockSequence: sequence,
      });
      toast.success(`Block sequence updated! Program is now ${sequence.length * 7} weeks.`);
      onClose();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to update block sequence";
      toast.error(message);
    }
  };

  const hasChanges = JSON.stringify(sequence) !== JSON.stringify(currentSequence);

  return (
    <Sheet title="Training blocks" description="Each block is 7 weeks, and the seventh is a deload." onClose={onClose} testId="block-editor">
        {/* Current sequence visual */}
        <div>
          <div className="text-sm font-medium mb-2">Your blocks</div>
          <div className="flex flex-wrap gap-2">
            {sequence.map((blockType, idx) => {
              const isPast = idx < currentBlockIndex;
              const isCurrent = idx === currentBlockIndex;
              const canRemove = idx >= minBlocks;

              return (
                <div
                  key={idx}
                  style={blockChipStyle(blockType)}
                  className={`relative flex items-center gap-1 px-3 py-2 rounded-lg border text-sm font-medium transition-all ${
                    isCurrent ? "ring-2 ring-primary" : ""
                  } ${isPast ? "opacity-60" : ""}`}
                >
                  <span>B{blockType}</span>
                  {isCurrent && (
                    <span className="text-[10px] ml-1">(current)</span>
                  )}
                  {isPast && (
                    <span className="text-[10px] ml-1">(done)</span>
                  )}
                  {canRemove && (
                    <button
                      onClick={() => handleRemoveBlock(idx)}
                      className="-my-2 -mr-2 grid size-11 place-items-center rounded-full transition-colors hover:bg-foreground/10"
                      aria-label={`Remove block ${idx + 1}`}
                    >
                      <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          <div className="text-xs text-muted-foreground mt-2">
            {sequence.length} blocks = {sequence.length * 7} weeks total
          </div>
        </div>

        {/* Add block buttons */}
        <div>
          <div className="text-sm font-medium mb-2">Add a block</div>
          <div className="grid gap-2">
            {[1, 2, 3].map((blockType) => (
              <Button
                key={blockType}
                variant="outline"
                size="sm"
                onClick={() => handleAddBlock(blockType)}
                disabled={sequence.length >= maxBlocks}
              >
                + {BLOCK_LABELS[blockType]}
              </Button>
            ))}
          </div>
        </div>

        {/* Block descriptions */}
        <div className="text-sm text-muted-foreground space-y-1">
          <div><strong>Block 1:</strong> Volume phase: higher reps, moderate intensity (75-90%)</div>
          <div><strong>Block 2:</strong> Strength phase: moderate reps, higher intensity (85-95%)</div>
          <div><strong>Block 3:</strong> Peak phase: low reps, peak intensity (90-105%)</div>
        </div>

        <Button size="lg" className="w-full" onClick={handleSave} disabled={!hasChanges || updateBlockSequence.isPending}>
          {updateBlockSequence.isPending ? "Saving…" : "Save"}
        </Button>
    </Sheet>
  );
}
