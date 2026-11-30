const REASONS: Record<string, string> = {
  accepted: "Correct solution submitted",
  simultaneous_acceptance: "Both correct submissions arrived at the same time",
  timeout_draw: "Time ran out without a correct submission",
  forfeit: "Match ended by forfeit",
  disconnect_forfeit: "A player did not reconnect in time",
  both_disconnected: "Both players disconnected",
  invite_expired: "The invite expired before another player joined",
  room_cancelled: "The room was closed before the match started",
  realtime_unavailable: "The connection service was interrupted",
  invalid_match: "The match could not start",
  participant_unavailable: "A player is no longer available",
  judge_unavailable: "Code testing is temporarily unavailable",
  judge_grace_expired: "Code testing did not finish in time",
  tournament_cancelled: "The tournament was cancelled",
  insufficient_check_in: "Fewer than eight players checked in",
  service_unavailable_at_start: "The tournament could not start because the service was unavailable",
  pause_expired: "The tournament stayed paused for 30 minutes",
  organizer_cancelled: "Cancelled by the organizer",
  service_interrupted: "The tournament connection was interrupted",
  attempt_limit: "The round has reached its retry limit",
  participant_or_capacity_unavailable: "A player or match slot is unavailable",
  missing_match: "The round needs to be restarted",
  judge_or_match_unavailable: "The match could not finish",
  draw: "The match ended in a draw",
  no_show: "Advanced because the other player was not ready",
  both_no_show: "Neither player confirmed they were ready",
};
export function matchReasonLabel(reason: string | null | undefined): string {
  return reason ? REASONS[reason] ?? "Result details are unavailable" : "Result details are unavailable";
}
const ROUND_STATES: Record<string, string> = {
  registration: "Registration open", live: "In progress", cancelled: "Cancelled", paused: "Paused", completed: "Finished",
  waiting_players: "Waiting for players", ready: "Ready check", active: "In progress", result_pending: "Confirming result",
};
export function roundStateLabel(state: string): string { return ROUND_STATES[state] ?? "Waiting for an update"; }
