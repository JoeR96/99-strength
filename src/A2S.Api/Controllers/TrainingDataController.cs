using System.Text;
using A2S.Api.Extensions;
using A2S.Application.Commands.FreshStart;
using A2S.Application.Common;
using A2S.Application.Interfaces;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace A2S.Api.Controllers;

/// <summary>Start fresh (You): export everything, end the plan, or wipe the training data into a backup that can be put back.</summary>
[ApiController]
[Route("api/v1/training-data")]
[Authorize]
public class TrainingDataController : ControllerBase
{
    private readonly IMediator _mediator;
    private readonly ITrainingDataVault _vault;
    private readonly ICurrentUserService _currentUser;

    public TrainingDataController(IMediator mediator, ITrainingDataVault vault, ICurrentUserService currentUser)
    {
        _mediator = mediator;
        _vault = vault;
        _currentUser = currentUser;
    }

    /// <summary>All of the user's training data as one JSON file.</summary>
    [HttpGet("export")]
    public async Task<IActionResult> Export(CancellationToken cancellationToken)
    {
        var user = PlanAccess.RequireUser(_currentUser);
        return user.IsFailure
            ? user.ToProblemResult()
            : File(Encoding.UTF8.GetBytes(await _vault.ExportAsync(user.Value, cancellationToken)), "application/json", "99-strength-export.json");
    }

    /// <summary>Stops the active plan and program; both are kept.</summary>
    [HttpPost("end-plan")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> EndPlan(CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new EndPlanCommand(), cancellationToken);
        return result.IsFailure ? result.ToProblemResult() : NoContent();
    }

    /// <summary>Wipes the training data into a backup.</summary>
    [HttpPost("wipe")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Wipe(CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new WipeTrainingDataCommand(), cancellationToken);
        return result.IsFailure ? result.ToProblemResult() : NoContent();
    }

    [HttpGet("backups")]
    [ProducesResponseType(typeof(IReadOnlyList<TrainingBackupDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> Backups(CancellationToken cancellationToken)
    {
        var user = PlanAccess.RequireUser(_currentUser);
        return user.IsFailure ? user.ToProblemResult() : Ok(await _vault.ListBackupsAsync(user.Value, cancellationToken));
    }

    /// <summary>Puts a backup back; what was there becomes a backup itself.</summary>
    [HttpPost("backups/{id:guid}/restore")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Restore([FromRoute] Guid id, CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new RestoreTrainingDataCommand(id), cancellationToken);
        return result.IsFailure ? result.ToProblemResult() : NoContent();
    }
}
