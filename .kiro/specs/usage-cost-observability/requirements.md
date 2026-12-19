# Requirements Document

## Introduction

Token Usage & Cost Observability surfaces LLM token consumption and estimated USD cost to DeepTutor users across all three entry points (Typer CLI, FastAPI/WebSocket API, and Python SDK). Today this data already exists internally — every LLM provider returns a `usage` dict with `prompt_tokens`/`completion_tokens`, and `deeptutor/logging/stats/llm_stats.py` (`LLMStats`, `MODEL_PRICING`, `get_pricing`, `estimate_tokens`) computes per-module token counts and USD cost — but it is only written to terminal logs. It is never surfaced to consumers, persisted per turn or per session, or exposed on the streaming protocol.

This feature closes that gap by aggregating token usage and cost for each chat turn, exposing it through a new additive `StreamEvent` type, persisting per-turn and per-session totals, and rendering an optional summary in the CLI. Cost figures are explicitly framed as estimates and degrade gracefully when a model's pricing is unknown or when a provider omits usage data. All changes are additive and backward-compatible so existing event consumers and tests are not broken.

## Glossary

- **Usage_Aggregator**: The component responsible for accumulating per-LLM-call token counts and cost into per-turn and per-session totals across the multiple LLM calls a capability may make.
- **Usage_Event**: A new `StreamEvent` of a new event type carrying structured token usage and cost data for a turn (and, where applicable, running session totals).
- **Stream_Protocol**: The `StreamEvent` / `StreamEventType` contract defined in `deeptutor/core/stream.py` and emitted via `StreamBus` (`deeptutor/core/stream_bus.py`).
- **LLM_Stats**: The existing `LLMStats` tracker in `deeptutor/logging/stats/llm_stats.py` that records calls, token totals, and USD cost.
- **Pricing_Table**: The existing `MODEL_PRICING` mapping plus `get_pricing` lookup in `deeptutor/logging/stats/llm_stats.py`.
- **Reported_Tokens**: Token counts returned directly by an LLM provider in its `usage` dict (`prompt_tokens`, `completion_tokens`).
- **Estimated_Tokens**: Token counts computed by `estimate_tokens` when a provider does not return usage data.
- **Cost_Estimate**: A USD amount derived from token counts and the Pricing_Table, explicitly labeled as a non-authoritative estimate.
- **Turn**: A single user message and its complete assistant response, identified by `turn_id` and persisted via `deeptutor/services/session/` (SQLite store + turn runtime).
- **Session**: An ordered collection of Turns identified by `session_id`.
- **CLI_Renderer**: The DeepTutor Typer CLI output renderer that displays turn results to the terminal.
- **Session_Store**: The SQLite persistence layer in `deeptutor/services/session/sqlite_store.py`.
- **Turn_Runtime**: The `TurnRuntimeManager` in `deeptutor/services/session/turn_runtime.py` that runs a turn and persists its events.
- **Consumer**: Any of the three entry points that read the Stream_Protocol — CLI, WebSocket API, or Python SDK.

## Requirements

### Requirement 1: Per-call usage capture and aggregation

**User Story:** As a DeepTutor maintainer, I want every LLM call's token usage to be captured and aggregated per turn, so that multi-call capabilities report accurate cumulative totals.

#### Acceptance Criteria

1. WHEN an LLM provider returns a `usage` dict containing `prompt_tokens` and `completion_tokens`, THE Usage_Aggregator SHALL record the Reported_Tokens for that call.
2. IF an LLM provider does not return a `usage` dict, THEN THE Usage_Aggregator SHALL record Estimated_Tokens computed via `estimate_tokens` and SHALL mark the call's token source as estimated.
3. WHEN a single Turn issues multiple LLM calls, THE Usage_Aggregator SHALL produce the Turn totals by adding `prompt_tokens`, `completion_tokens`, total tokens, and Cost_Estimate across all calls within that Turn.
4. THE Usage_Aggregator SHALL reuse LLM_Stats and the Pricing_Table rather than introducing a parallel pricing or counting implementation.
5. WHEN a Turn includes at least one Estimated_Tokens call alongside at least one Reported_Tokens call, THE Usage_Aggregator SHALL mark the Turn token source as mixed.
6. WHEN any call within a Turn uses Estimated_Tokens, THE Usage_Aggregator SHALL mark the Turn token source as mixed regardless of the proportion of reported versus estimated calls.

### Requirement 2: Cost estimation with graceful pricing fallback

**User Story:** As a user, I want cost figures to degrade gracefully when pricing is unknown, so that I am never shown a confidently wrong cost.

#### Acceptance Criteria

1. WHEN a model has an entry in the Pricing_Table, THE Usage_Aggregator SHALL compute the Cost_Estimate as `(prompt_tokens / 1000 * input_rate) + (completion_tokens / 1000 * output_rate)` using that model's input and output rates.
2. IF a model has no matching entry in the Pricing_Table, THEN THE Usage_Aggregator SHALL mark the Cost_Estimate as unavailable rather than reporting a value derived from a substitute model's pricing.
3. WHERE a Cost_Estimate is reported, THE Consumer SHALL label the value as an estimate and SHALL NOT present it as authoritative billing.
4. WHEN token counts for a Turn are Estimated_Tokens, THE Usage_Aggregator SHALL mark the resulting Cost_Estimate as derived from estimated tokens.
5. THE Usage_Aggregator SHALL represent the cost currency as USD in all reported usage data.

### Requirement 3: Additive Usage_Event on the Stream_Protocol

**User Story:** As a frontend or SDK developer, I want a structured usage event on the existing stream, so that I can render a cost/usage badge without parsing logs.

#### Acceptance Criteria

1. THE Stream_Protocol SHALL define a new Usage_Event type that is additive to the existing `StreamEventType` set.
2. WHEN a Turn completes successfully, THE Stream_Protocol SHALL emit exactly one Usage_Event carrying the Turn's `prompt_tokens`, `completion_tokens`, total tokens, Cost_Estimate, currency, model identifier, token source indicator, and cost availability indicator.
3. WHEN a Usage_Event is emitted, THE Stream_Protocol SHALL include the running cumulative Session totals for `prompt_tokens`, `completion_tokens`, total tokens, and Cost_Estimate in the event metadata.
4. THE Usage_Event SHALL be serializable to a dictionary via the existing `to_dict` mechanism without requiring changes to existing event fields.
5. WHERE a Consumer receives a Usage_Event whose type it does not recognize, THE Consumer SHALL ignore the event without error.
6. WHEN a Usage_Event is emitted for a Turn, THE Stream_Protocol SHALL emit it before the `DONE` event for that Turn.

### Requirement 4: Backward compatibility for existing consumers

**User Story:** As a maintainer, I want the usage feature to be strictly additive, so that existing consumers and tests continue to work unchanged.

#### Acceptance Criteria

1. THE Stream_Protocol SHALL retain all existing `StreamEventType` values and their string values unchanged.
2. THE Stream_Protocol SHALL retain all existing `StreamEvent` fields and their default values unchanged.
3. WHEN the usage feature is active, THE Stream_Protocol SHALL continue to emit existing event types in their existing order for a Turn.
4. IF usage data cannot be produced for a Turn due to a usage-tracking failure, THEN THE Stream_Protocol SHALL complete the Turn with the existing event sequence only and SHALL omit the Usage_Event.

### Requirement 5: Per-turn and per-session persistence

**User Story:** As a user reviewing past sessions, I want token and cost totals stored per turn and per session, so that I can see historical usage.

#### Acceptance Criteria

1. WHEN a Turn completes, THE Session_Store SHALL persist the Turn's `prompt_tokens`, `completion_tokens`, total tokens, Cost_Estimate, currency, token source indicator, and cost availability indicator.
2. WHEN a Turn's usage is persisted, THE Session_Store SHALL update the parent Session's cumulative `prompt_tokens`, `completion_tokens`, total tokens, and Cost_Estimate.
3. THE Session_Store SHALL apply schema changes additively so that existing sessions, turns, messages, and turn events remain readable.
4. WHEN a stored Turn has a cost availability indicator of unavailable, THE Session_Store SHALL persist the token totals and SHALL persist the Cost_Estimate as unavailable rather than zero.
5. WHEN a Session is retrieved, THE Session_Store SHALL return the persisted cumulative Session usage totals.

### Requirement 6: CLI usage and cost summary

**User Story:** As a CLI user, I want an optional usage and cost summary at the end of a turn, so that I can monitor my consumption while keeping default output clean.

#### Acceptance Criteria

1. WHERE the usage summary option is enabled, WHEN a Turn completes, THE CLI_Renderer SHALL display the Turn's total tokens, `prompt_tokens`, `completion_tokens`, and Cost_Estimate.
2. WHERE the usage summary option is disabled, THE CLI_Renderer SHALL NOT display the usage summary.
3. WHEN the CLI_Renderer displays a Cost_Estimate, THE CLI_Renderer SHALL label the value as an estimate.
4. IF the cost availability indicator for a Turn is unavailable, THEN THE CLI_Renderer SHALL display the Turn's token totals regardless of the usage summary option setting and SHALL display the cost as unavailable.
5. WHERE the CLI_Renderer runs in an interactive REPL session, WHEN a Turn completes, THE CLI_Renderer SHALL display the cumulative Session usage totals regardless of the usage summary option setting.

### Requirement 7: WebSocket and SDK usage exposure

**User Story:** As a frontend developer, I want the WebSocket and SDK to deliver the structured usage event, so that I can render a cost/usage badge.

#### Acceptance Criteria

1. WHEN a Usage_Event is emitted for a Turn, THE WebSocket API SHALL serialize and transmit the Usage_Event to subscribed clients using the existing event serialization format.
2. WHEN a Usage_Event is emitted for a Turn, THE Python SDK SHALL yield the Usage_Event to the SDK caller through the existing stream interface.
3. THE WebSocket API SHALL include the Turn and Session usage totals in the transmitted Usage_Event metadata.
4. WHEN a Usage_Event is persisted as a turn event, THE Turn_Runtime SHALL make the Usage_Event available to clients that reconnect and replay the Turn's event backlog.

### Requirement 8: Privacy of usage data

**User Story:** As a privacy-conscious user, I want usage reporting to exclude prompt and response content, so that observability does not leak conversation data.

#### Acceptance Criteria

1. THE Usage_Event SHALL contain only token counts, Cost_Estimate, currency, model identifier, token source indicator, cost availability indicator, and call count.
2. THE Usage_Event SHALL NOT contain prompt text, system prompt text, response text, or attachment content.
3. THE Session_Store SHALL persist only numeric usage totals and usage metadata and SHALL NOT persist prompt or response content as part of the usage data.

### Requirement 9: Resilience and isolation of usage tracking

**User Story:** As a user, I want usage tracking failures to never break my chat turn, so that observability is non-intrusive.

#### Acceptance Criteria

1. IF the Usage_Aggregator raises an error while recording or aggregating usage, THEN THE Stream_Protocol SHALL complete the Turn's primary result without propagating the usage error to the Consumer.
2. IF persisting usage totals fails, THEN THE Session_Store SHALL complete and persist the Turn's primary result and events.
3. WHEN usage tracking fails for a Turn, THE system SHALL log the failure through the existing logging system.
