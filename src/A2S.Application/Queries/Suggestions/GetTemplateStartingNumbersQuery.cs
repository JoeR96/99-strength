using A2S.Application.Common;
using A2S.Application.Hevy;
using A2S.Application.SuggestedPlans;
using A2S.Domain.Common;
using A2S.Domain.Services;
using MediatR;

namespace A2S.Application.Queries.Suggestions;

/// <summary>Suggested training maxes for a plan template's inputs, before the plan exists, from the person's Hevy history.</summary>
public sealed record GetTemplateStartingNumbersQuery(string Key) : IQuery<Result<TemplateStartingNumbersDto>>;

/// <summary><c>HevyStatus</c> as in <see cref="StartingNumbersSuggestionsDto"/>.</summary>
public sealed record TemplateStartingNumbersDto(string HevyStatus, IReadOnlyList<TemplateStartingNumberDto> Items);

/// <summary>One training-max input (<c>benchTm</c>, …) and the lift it belongs to.</summary>
public sealed record TemplateStartingNumberDto(string InputKey, string ExerciseName, StartingNumberSuggestionDto? Suggestion);

public sealed class GetTemplateStartingNumbersQueryHandler
    : IRequestHandler<GetTemplateStartingNumbersQuery, Result<TemplateStartingNumbersDto>>
{
    private readonly ICurrentUserService _currentUser;
    private readonly HevyStrengthHistory _history;
    private readonly HevyTemplateCatalogue _catalogue;
    private readonly ILocalClock _clock;

    public GetTemplateStartingNumbersQueryHandler(
        ICurrentUserService currentUser, HevyStrengthHistory history, HevyTemplateCatalogue catalogue, ILocalClock clock)
    {
        _currentUser = currentUser ?? throw new ArgumentNullException(nameof(currentUser));
        _history = history ?? throw new ArgumentNullException(nameof(history));
        _catalogue = catalogue ?? throw new ArgumentNullException(nameof(catalogue));
        _clock = clock ?? throw new ArgumentNullException(nameof(clock));
    }

    public async Task<Result<TemplateStartingNumbersDto>> Handle(GetTemplateStartingNumbersQuery request, CancellationToken cancellationToken)
    {
        var userId = _currentUser.GetUserId();
        if (userId is null)
        {
            return Result.Failure<TemplateStartingNumbersDto>("User must be authenticated.", ErrorCode.Unauthenticated);
        }

        if (PlanTemplates.All.FirstOrDefault(t => string.Equals(t.Key, request.Key, StringComparison.OrdinalIgnoreCase)) is not { } template)
        {
            return Result.Failure<TemplateStartingNumbersDto>($"No plan template '{request.Key}'.", ErrorCode.NotFound);
        }

        var lifts = LiftsByInput(template, _clock.Today());
        var history = await _history.LoadAsync(userId.Value, cancellationToken);
        var templateLinks = await _catalogue.TemplateIdsAsync(userId.Value, cancellationToken);
        var today = _clock.Today();

        var items = lifts.Select(lift =>
        {
            var (_, sets) = HevySets.For(lift.Name, lift.TemplateId, history.Workouts, templateLinks, _clock);
            var suggestion = TrainingMaxSuggester.ForTrainingMax(sets, today);
            return new TemplateStartingNumberDto(lift.InputKey, lift.Name, suggestion is null ? null : StartingNumberSuggestionDto.From(suggestion));
        }).ToList();
        return Result.Success(new TemplateStartingNumbersDto(HevySets.StatusText(history.Status), items));
    }

    /// <summary>
    /// The lift behind each training-max input. The template only says so in code, so it is built once with a
    /// different training max per input, and the lift that carries that number is the input's lift.
    /// </summary>
    private static List<(string InputKey, string Name, string TemplateId)> LiftsByInput(IPlanTemplate template, DateOnly today)
    {
        var markers = template.Inputs
            .Where(i => i.Key != "startWeightKg")
            .Select((input, index) => (input.Key, Marker: input.Minimum + 1 + index))
            .ToList();
        var spec = template.Build(new PlanTemplateInputs(
            markers.ToDictionary(m => m.Key, m => (decimal?)m.Marker, StringComparer.OrdinalIgnoreCase), template.DefaultStartWeightKg, today));

        return markers
            .Select(m => (m.Key, Exercise: spec.Exercises.FirstOrDefault(e => e.TrainingMaxValue == m.Marker)))
            .Where(x => x.Exercise is not null)
            .Select(x => (x.Key, x.Exercise!.TemplateName, x.Exercise.ExternalTemplateId ?? string.Empty))
            .ToList();
    }
}
