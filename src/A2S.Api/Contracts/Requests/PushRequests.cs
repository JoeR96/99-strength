namespace A2S.Api.Contracts.Requests;

/// <summary>
/// Request body for <c>POST /api/v1/push/subscribe</c>: the browser's <c>PushSubscription.toJSON()</c>
/// flattened, plus the local time the "time to train" nudge is wanted (default 17:30)
/// and which daily nudges this device gets. A null flag keeps the stored choice (on for a new device).
/// </summary>
public sealed record SubscribePushRequest(
    string Endpoint,
    string P256dh,
    string Auth,
    string? UserAgent,
    TimeOnly? SessionStartTime,
    bool? SessionNudgeEnabled = null,
    bool? HabitNudgeEnabled = null);

/// <summary>Request body for <c>DELETE /api/v1/push/subscribe</c>.</summary>
public sealed record UnsubscribePushRequest(string Endpoint);
