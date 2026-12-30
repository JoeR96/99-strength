using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using A2S.Application.Interfaces;
using A2S.Tests.Shared;
using FluentAssertions;

namespace A2S.Api.Tests.Integration;

/// <summary>Start fresh over HTTP: ending the plan keeps the program, a wipe empties the account, a restore brings it back.</summary>
[Collection("Integration")]
public class TrainingDataControllerTests
{
    private const string Url = "/api/v1/training-data";
    private readonly TestWebApplicationFactory<Program> _factory;

    public TrainingDataControllerTests(TestWebApplicationFactory<Program> factory)
    {
        _factory = factory;
    }

    private async Task<HttpClient> ClientWithPlanAsync()
    {
        var client = _factory.CreateAuthenticatedClient($"user_{Guid.NewGuid():N}");
        var started = await client.PostAsJsonAsync("/api/v1/plans/suggested/cut-to-85", new { benchTm = 80, squatTm = 100, ohpTm = 50, deadliftTm = 120, startWeightKg = 95 });
        started.StatusCode.Should().Be(HttpStatusCode.Created);
        return client;
    }

    private static async Task<int> ProgramsAsync(HttpClient client) =>
        (await client.GetFromJsonAsync<JsonElement>("/api/v1/workouts")).GetArrayLength();

    [Fact]
    public async Task EndPlan_LeavesNoActivePlanOrProgram_ButKeepsTheProgram()
    {
        var client = await ClientWithPlanAsync();

        (await client.PostAsync($"{Url}/end-plan", null)).StatusCode.Should().Be(HttpStatusCode.NoContent);

        (await client.GetAsync("/api/v1/plans/active")).StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await client.GetAsync("/api/v1/workouts/current")).IsSuccessStatusCode.Should().BeFalse();
        (await ProgramsAsync(client)).Should().Be(1);
    }

    [Fact]
    public async Task Wipe_ThenRestore_BringsThePlanBack()
    {
        var client = await ClientWithPlanAsync();
        var plan = await client.GetStringAsync("/api/v1/plans/active");

        (await client.PostAsync($"{Url}/wipe", null)).StatusCode.Should().Be(HttpStatusCode.NoContent);
        (await ProgramsAsync(client)).Should().Be(0);

        var backup = (await client.GetFromJsonAsync<List<TrainingBackupDto>>($"{Url}/backups"))!.Single();
        (await client.PostAsync($"{Url}/backups/{backup.Id}/restore", null)).StatusCode.Should().Be(HttpStatusCode.NoContent);
        (await client.GetStringAsync("/api/v1/plans/active")).Should().Be(plan);
        (await client.PostAsync($"{Url}/backups/{Guid.NewGuid()}/restore", null)).StatusCode.Should().Be(HttpStatusCode.NotFound);
    }
}
