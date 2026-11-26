"use client";

import { useEffect, useLayoutEffect, useReducer, useRef } from "react";
import { DuelLobby } from "./DuelLobby";
import { DuelResults } from "./DuelResults";
import { duelReducer, getMatchSetup, initialDuelState, SEARCH_MS, SUBMIT_MS } from "./duelMachine";
import { MatchmakingOverlay } from "./MatchmakingOverlay";
import { MatchView } from "./MatchView";

/**
 * Owns every duel timer. Each timer lives in an effect keyed to the phase it serves, so leaving a phase
 * (cancel, reset, results, navigation) always clears it.
 */
export function DemoDuelArena() {
  const [state, dispatch] = useReducer(duelReducer, initialDuelState);
  const queueButtonRef = useRef<HTMLButtonElement>(null);
  const setup = getMatchSetup(state);
  const { phase, paused, submitting, countdown } = state;

  useEffect(() => {
    if (phase !== "searching") return;
    const id = setTimeout(() => dispatch({ type: "MATCH_FOUND" }), SEARCH_MS);
    return () => clearTimeout(id);
  }, [phase]);

  useEffect(() => {
    if (phase !== "intro") return;
    const id = setTimeout(() => dispatch({ type: "COUNTDOWN" }), countdown > 0 ? 1000 : 600);
    return () => clearTimeout(id);
  }, [phase, countdown]);

  useEffect(() => {
    if (phase !== "active" || paused || submitting) return;
    const id = setInterval(() => dispatch({ type: "TICK" }), 1000);
    return () => clearInterval(id);
  }, [phase, paused, submitting]);

  useEffect(() => {
    if (!submitting) return;
    const id = setTimeout(() => dispatch({ type: "SUBMIT_DONE" }), SUBMIT_MS);
    return () => clearTimeout(id);
  }, [submitting]);

  // Next.js hides visited routes instead of unmounting them; pause the match when this page is hidden.
  useLayoutEffect(() => () => dispatch({ type: "PAUSE" }), []);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [phase]);

  function cancel() {
    dispatch({ type: "CANCEL" });
    requestAnimationFrame(() => queueButtonRef.current?.focus());
  }

  if (phase === "active") return <MatchView state={state} setup={setup} dispatch={dispatch} />;

  if (phase === "results") {
    return (
      <DuelResults
        state={state}
        setup={setup}
        onRematch={() => dispatch({ type: "QUEUE" })}
        onLobby={() => dispatch({ type: "RESET" })}
      />
    );
  }

  return (
    <>
      <div inert={phase !== "idle"}>
        <DuelLobby
          difficulty={state.difficulty}
          onDifficulty={(difficulty) => dispatch({ type: "SET_DIFFICULTY", difficulty })}
          onQueue={() => dispatch({ type: "QUEUE" })}
          queueButtonRef={queueButtonRef}
        />
      </div>
      {phase === "searching" || phase === "intro" ? (
        <MatchmakingOverlay
          phase={phase}
          difficulty={state.difficulty}
          countdown={countdown}
          setup={setup}
          onCancel={cancel}
        />
      ) : null}
    </>
  );
}
