using A2S.Api.Extensions;
using A2S.Application.Mobility;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace A2S.Api.Controllers;

/// <summary>The four-weekly mobility check: five home measurements per local date.</summary>
[ApiController]
[Route("api/v1/mobility-checks")]
[Authorize]
public class MobilityChecksController : ControllerBase
{
    private readonly IMediator _mediator;

    public MobilityChecksController(IMediator mediator)
    {
        _mediator = mediator;
    }

    /// <summary>Every check, oldest first.</summary>
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<MobilityCheckDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> List(CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new ListMobilityChecksQuery(), cancellationToken);
        return result.IsFailure ? result.ToProblemResult() : Ok(result.Value);
    }

    /// <summary>Saves the check for a date; the same date again replaces it.</summary>
    [HttpPut("{date}")]
    [ProducesResponseType(typeof(MobilityCheckDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Save([FromRoute] DateOnly date, [FromBody] MobilityMeasurementsDto results, CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new SaveMobilityCheckCommand(date, results), cancellationToken);
        return result.IsFailure ? result.ToProblemResult() : Ok(result.Value);
    }
}
