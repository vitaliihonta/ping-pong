import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  type Competition,
  type CompetitionGame,
  displayName,
} from "@/entities/competition";
import { ApiError } from "@/shared/api/request";
import {
  prepareVoice,
  saveVoice,
  type VoiceLanguage,
} from "../api/voice.client";
import {
  type CaptureEvent,
  openVoiceMicrophone,
} from "../model/browser-voice-capture";

const languageExamples = {
  en: "Point for Anna / Anna one · Undo point / Redo point",
  uk: "Бал для Анни / Анна один · Скасуй бал / Поверни бал",
  cs: "Bod pro Annu / Anna jedna · Vrať bod / Obnov bod",
};

export function ScoreboardVoice({
  competition,
  game,
  playerId,
  enabled,
  refresh,
  saved,
}: {
  competition: Competition;
  game: CompetitionGame;
  playerId: string;
  enabled: boolean;
  refresh: () => void;
  saved: (game: CompetitionGame) => Promise<void>;
}) {
  const [language, setLanguage] = useState<VoiceLanguage>("en");
  const [aliases, setAliases] = useState<Record<string, string>>({});
  const [requirePrefix, setRequirePrefix] = useState(false);
  const [mode, setMode] = useState<"preview" | "live" | null>(null);
  const [status, setStatus] = useState("");
  const [transcript, setTranscript] = useState("");
  const active = useRef<AbortController | null>(null);
  const historyVersion = useRef(game.historyVersion ?? 0);

  const stop = useCallback((message: string) => {
    active.current?.abort();
    active.current = null;
    setMode(null);
    setTranscript("");
    setStatus(message);
  }, []);

  useLayoutEffect(() => {
    historyVersion.current = game.historyVersion ?? 0;
    if (!enabled && active.current)
      stop("Voice stopped. No scoring actions are available.");
  }, [enabled, game.historyVersion, stop]);

  useLayoutEffect(
    () => () => {
      active.current?.abort();
      active.current = null;
    },
    [],
  );

  useEffect(() => {
    const leave = () => {
      if (active.current) stop("Voice stopped when you left the scoreboard.");
    };
    const hide = () => {
      if (document.hidden) leave();
    };
    const offline = () => {
      if (active.current)
        stop("Connection lost. Arm voice again once you're online.");
    };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", leave);
    window.addEventListener("offline", offline);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", leave);
      window.removeEventListener("offline", offline);
    };
  }, [stop]);

  async function arm(preview: boolean) {
    if (!enabled || active.current || document.hidden) return;
    if (!window.isSecureContext || !crypto.randomUUID) {
      setStatus("Open the scoreboard over HTTPS to use voice scoring.");
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    const sessionId = crypto.randomUUID();
    const scope = {
      accountId: playerId,
      competitionId: competition.id,
      gameId: game.id,
    };
    const settings = {
      language,
      requirePrefix,
      aliases: Object.entries(aliases).map(([id, names]) => ({
        playerId: id,
        names,
      })),
    };
    let sending = false;
    let capturedVersion = historyVersion.current;
    const current = () =>
      active.current === controller && !signal.aborted && !document.hidden;
    active.current = controller;
    setMode(preview ? "preview" : "live");
    setTranscript("");
    setStatus("Opening microphone…");

    async function handle(event: CaptureEvent) {
      if (!current()) return;
      if (event.type === "ready") {
        setStatus("Listening…");
        return;
      }
      if (event.type === "speech") {
        capturedVersion = historyVersion.current;
        if (!sending) setStatus("Speech detected…");
        return;
      }
      if (event.type === "discarded") {
        if (!sending)
          setStatus("That clip was too long. Say one command at a time.");
        return;
      }
      if (sending) {
        setStatus("Still processing the previous command. Try again.");
        return;
      }
      sending = true;
      const action = { sessionId, utteranceId: crypto.randomUUID() };
      let saving = false;
      setTranscript("");
      setStatus("Sending speech to Whisper…");
      try {
        const prepared = await prepareVoice(
          scope,
          { ...settings, ...action, historyVersion: capturedVersion, preview },
          event.audio,
          AbortSignal.any([signal, AbortSignal.timeout(12_000)]),
        );
        if (!current()) return;
        if ("transcript" in prepared && preview)
          setTranscript(prepared.transcript);
        switch (prepared.status) {
          case "preview":
            setStatus(prepared.label);
            break;
          case "unclear":
            setStatus("Command unclear. Try a distinct name.");
            break;
          case "ineligible":
            setStatus("That score change is unavailable.");
            break;
          case "ready": {
            if (preview) break;
            saving = true;
            setStatus("Saving score change…");
            const result = await saveVoice(
              scope,
              action,
              AbortSignal.any([signal, AbortSignal.timeout(8_000)]),
            );
            await saved(result);
            if (current()) setStatus(`${prepared.label} · Saved`);
          }
        }
      } catch (error) {
        if (saving) refresh();
        if (!current()) return;
        if (
          error instanceof ApiError &&
          error.status === 409 &&
          error.code !== "VOICE_GAME_UNAVAILABLE"
        ) {
          setStatus(error.message);
        } else {
          stop(
            saving
              ? "Could not confirm the save. Check the refreshed score before repeating the command."
              : error instanceof ApiError
                ? error.message
                : "Could not send speech to Whisper. Arm voice again to retry.",
          );
        }
      } finally {
        sending = false;
      }
    }

    try {
      await openVoiceMicrophone(
        signal,
        (event) => void handle(event),
        () => {
          if (current())
            stop("Microphone unavailable. Arm voice again to retry.");
        },
      );
    } catch (error) {
      if (!current()) return;
      stop(
        error instanceof DOMException && error.name === "NotAllowedError"
          ? "Allow microphone access to use voice scoring."
          : error instanceof Error
            ? error.message
            : "Could not open the microphone.",
      );
    }
  }

  return (
    <details
      className="space-y-3 rounded-md border p-3"
      onToggle={(event) => {
        if (!event.currentTarget.open && active.current) stop("Voice off");
      }}
    >
      <summary className="cursor-pointer font-semibold">
        Voice scoring{mode ? " · Armed" : ""}
      </summary>
      <p className="text-sm text-muted-foreground">
        While armed, speech clips are sent to Cloudflare for Whisper
        transcription.
      </p>
      <fieldset
        disabled={mode !== null}
        className="flex flex-wrap gap-3 disabled:opacity-70"
      >
        <label className="grid gap-1 text-sm">
          Language
          <select
            className="rounded border bg-card p-2"
            value={language}
            onChange={(event) =>
              setLanguage(event.currentTarget.value as VoiceLanguage)
            }
          >
            <option value="en">English</option>
            <option value="uk">Українська</option>
            <option value="cs">Čeština</option>
          </select>
        </label>
        {game.players.map(({ id }) => (
          <label key={id} className="grid gap-1 text-sm">
            Aliases for {displayName(competition, id)}
            <input
              className="w-44 rounded border bg-card p-2"
              maxLength={160}
              placeholder="Comma-separated"
              value={aliases[id] ?? ""}
              onChange={(event) =>
                setAliases({ ...aliases, [id]: event.currentTarget.value })
              }
            />
          </label>
        ))}
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={requirePrefix}
            onChange={(event) => setRequirePrefix(event.currentTarget.checked)}
          />
          Say “Ping Pong” first
        </label>
      </fieldset>
      <p className="text-sm text-muted-foreground">
        {languageExamples[language]}
      </p>
      <div className="flex flex-wrap gap-2">
        {mode ? (
          <button
            type="button"
            className="action"
            onClick={() => stop("Voice off")}
          >
            Stop voice
          </button>
        ) : (
          <>
            <button
              type="button"
              className="action"
              disabled={!enabled}
              onClick={() => void arm(true)}
            >
              Preview commands
            </button>
            <button
              type="button"
              className="action"
              disabled={!enabled}
              onClick={() => void arm(false)}
            >
              Arm voice
            </button>
          </>
        )}
      </div>
      <div role="status" className="wrap-anywhere text-sm">
        {mode === "preview" && "Preview · "}
        {status}
        {transcript && <p>Heard “{transcript}”</p>}
      </div>
    </details>
  );
}
