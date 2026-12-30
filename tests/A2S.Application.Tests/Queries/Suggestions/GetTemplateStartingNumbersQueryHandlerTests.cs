using A2S.Application.Common;
using A2S.Application.Hevy;
using A2S.Application.Interfaces;
using A2S.Application.Interfaces.Hevy;
using A2S.Application.Queries.Suggestions;
using A2S.Application.Services;
using A2S.Application.Tests.Hevy;
using A2S.Domain.Common;
using A2S.Domain.Repositories;
using FluentAssertions;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Time.Testing;
using NSubstitute;

namespace A2S.Application.Tests.Queries.Suggestions;

public class GetTemplateStartingNumbersQueryHandlerTests
{
    private const string Key = "fake-key";
    private static readonly UserId Joe = new("user_joe");

    private readonly IHevyClient _hevy = Substitute.For<IHevyClient>();
    private readonly GetTemplateStartingNumbersQueryHandler _handler;

    public GetTemplateStartingNumbersQueryHandlerTests()
    {
        var clock = new LocalClock(new FakeTimeProvider(new DateTimeOffset(2026, 11, 23, 12, 0, 0, TimeSpan.Zero)));
        var currentUser = Substitute.For<ICurrentUserService>();
        currentUser.UserId.Returns(Joe.Value);
        var keys = Substitute.For<IHevyKeyResolver>();
        keys.ForUserAsync(Joe, Arg.Any<CancellationToken>()).Returns(Key);
        _hevy.GetWorkoutsAsync(Key, 1, Arg.Any<CancellationToken>()).Returns(HevyResult<HevyPage<HevyWorkout>>.Success(new HevyPage<HevyWorkout>
        {
            Page = 1,
            PageCount = 1,
            Items =
            [
                new HevyWorkout
                {
                    Id = "w1",
                    Title = "Lift",
                    StartTime = new DateTimeOffset(2026, 11, 14, 10, 0, 0, TimeSpan.Zero),
                    EndTime = new DateTimeOffset(2026, 11, 14, 11, 0, 0, TimeSpan.Zero),
                    Exercises =
                    [
                        new HevyWorkoutExercise
                        {
                            ExerciseTemplateId = "79D0BB3A",
                            Title = "Bench Press (Barbell)",
                            Sets = [new HevyWorkoutSet { Index = 0, Type = "normal", WeightKg = 75, Reps = 5 }]
                        }
                    ]
                }
            ]
        }));
        var catalogue = new HevyTemplateCatalogue(
            _hevy, new InMemoryLinks(), Substitute.For<IExerciseLibraryProvider>(), Substitute.For<IUnitOfWork>(), clock);
        var history = new HevyStrengthHistory(_hevy, keys, new InMemorySnapshots(), new MemoryCache(new MemoryCacheOptions()), clock);
        _handler = new GetTemplateStartingNumbersQueryHandler(currentUser, history, catalogue, clock);
    }

    [Theory]
    [InlineData("cut-to-85", new[] { "benchTm", "squatTm", "ohpTm", "deadliftTm" })]
    [InlineData("plan-v3", new[] { "benchTm", "inclineSmithTm", "frontSquatTm" })]
    public async Task Names_the_lift_behind_every_training_max_and_suggests_the_ones_in_hevy(string key, string[] inputs)
    {
        var result = await _handler.Handle(new GetTemplateStartingNumbersQuery(key), CancellationToken.None);

        result.IsSuccess.Should().BeTrue(result.Error);
        result.Value.HevyStatus.Should().Be("ok");
        result.Value.Items.Select(i => i.InputKey).Should().Equal(inputs);
        result.Value.Items[0].ExerciseName.Should().Be("Bench Press (Barbell)");
        result.Value.Items[0].Suggestion!.SetWeightKg.Should().Be(75);
        result.Value.Items.Skip(1).Should().OnlyContain(i => i.Suggestion == null);
    }

    [Fact]
    public async Task An_unknown_template_is_not_found()
    {
        var result = await _handler.Handle(new GetTemplateStartingNumbersQuery("nope"), CancellationToken.None);
        result.IsFailure.Should().BeTrue();
        result.ErrorCode.Should().Be(ErrorCode.NotFound);
    }
}
