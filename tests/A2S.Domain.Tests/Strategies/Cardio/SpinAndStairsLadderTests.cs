using A2S.Domain.Aggregates.Cardio;
using A2S.Domain.Aggregates.Workout;
using A2S.Domain.Aggregates.Workout.Cardio;
using A2S.Domain.Common;
using A2S.Domain.ValueObjects;
using FluentAssertions;

namespace A2S.Domain.Tests.Strategies.Cardio;

/// <summary>The ladders with real time from day one: spin intervals, the easy ride and steady stairs.</summary>
public class SpinAndStairsLadderTests
{
    private static PlannedCardioBlock Block(CardioLanePreset preset, CardioStageState state) =>
        PlannedCardioBlock.From(preset.Lane, preset.Stages, preset.WarmUp, preset.CoolDown, preset.RequiresSpeed, state);

    private static CardioStageState Chosen(CardioLanePreset preset, decimal level) =>
        CardioLadder.Choose(CardioStageState.Start(preset.Stages), level, null);

    [Fact]
    public void Spin_intervals_are_35_minutes_ask_for_a_level_first_then_go_up_a_level_at_a_time()
    {
        var preset = CardioLanes.SpinIntervals();
        var start = CardioStageState.Start(preset.Stages);

        Block(preset, start).IsSettingsPending.Should().BeTrue();
        Block(preset, start).TotalMinutes.Should().Be(35);

        var state = CardioLadder.StepUp(preset.Stages, CardioLadder.Choose(start, 12m, null));

        state.Intensity.Should().Be(13m);
        state.StageIndex.Should().Be(0);
        Block(preset, state).Text.Should().Be("5 min easy (L3) → 4 × 4 min @ L13 / 3 min @ L3 → 5 min easy (L3)");
    }

    [Fact]
    public void Easy_ride_stays_20_minutes_and_goes_up_a_level()
    {
        var preset = CardioLanes.EasySpin();
        var state = CardioLadder.StepUp(preset.Stages, Chosen(preset, 7m));

        Block(preset, state).TotalMinutes.Should().Be(20);
        state.Intensity.Should().Be(8m);
    }

    [Theory]
    [InlineData(5)]
    [InlineData(18)]
    public void Steady_stairs_turn_into_hard_rounds_after_three_steps_whatever_the_starting_level(int level)
    {
        var preset = CardioLanes.SteadyStairs();
        var state = Chosen(preset, level);
        Block(preset, state).TotalMinutes.Should().Be(30);

        var steps = 0;
        while (state.StageIndex == 0 && steps++ < 10)
        {
            state = CardioLadder.StepUp(preset.Stages, state);
        }

        // A start near the top level (20) runs out of levels sooner.
        steps.Should().Be(level == 18 ? 3 : 4);
        state.StageIndex.Should().Be(1);
        state.Intensity.Should().BeNull("the hard level is asked for");
        Block(preset, state).Intervals.Should().Be(new IntervalFormat(4, 3, 3));
    }

    [Fact]
    public void A_step_back_gives_its_step_back_too()
    {
        var preset = CardioLanes.SteadyStairs();
        var state = Chosen(preset, 6m);
        state = CardioLadder.StepUp(preset.Stages, CardioLadder.StepUp(preset.Stages, state));
        state = CardioLadder.StepBack(state);
        state.Intensity.Should().Be(7m);

        state = CardioLadder.StepUp(preset.Stages, CardioLadder.StepUp(preset.Stages, state));

        (state.StageIndex, state.Intensity).Should().Be((0, 9m));
    }

    [Fact]
    public void Three_minute_rounds_become_4_by_4_at_the_level_reached()
    {
        var preset = CardioLanes.SteadyStairs();
        var state = Chosen(preset, 6m);
        while (state.StageIndex == 0)
        {
            state = CardioLadder.StepUp(preset.Stages, state);
        }

        state = CardioLadder.Choose(state, 10m, null);
        for (var i = 0; i < 3; i++)
        {
            state = CardioLadder.StepUp(preset.Stages, state);
        }

        (state.StageIndex, state.Intensity).Should().Be((2, 12m));
        Block(preset, state).TotalMinutes.Should().Be(30);
    }
}
