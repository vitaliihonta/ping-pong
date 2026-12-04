import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { currentPlayerQuery } from "@/entities/player/api";
import { ApiError } from "@/shared/api/request";
import {
  CompetitionSnapshotPending,
  competitionHref,
  competitionQuery,
  noteCompetitionRevision,
} from "./api";
import { refreshCompetition } from "./refresh";

export function useCompetitionLive(
  id: string,
  viewerId: string,
  open: boolean,
) {
  const client = useQueryClient();
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = false;
    let denied = false;
    let disabled = false;
    let running = false;
    let trailing = false;
    let wanted = -1;
    let catchupAttempts = 0;
    let catchup: number | undefined;
    let attempts = 0;
    let generation = 0;
    let source: EventSource | undefined;
    let reconnect: number | undefined;
    let poll: number | undefined;
    let watchdog: number | undefined;
    const { queryKey } = competitionQuery(id, viewerId);

    function stop() {
      active = false;
      generation++;
      source?.close();
      source = undefined;
      window.clearTimeout(reconnect);
      window.clearTimeout(poll);
      window.clearTimeout(watchdog);
      window.clearTimeout(catchup);
      setConnected(false);
    }

    async function refresh() {
      if (!active) return;
      if (running) {
        trailing = true;
        return;
      }
      running = true;
      const started = generation;
      try {
        await refreshCompetition(client, id, viewerId);
        window.clearTimeout(catchup);
      } catch (error) {
        if (
          generation === started &&
          error instanceof CompetitionSnapshotPending &&
          catchupAttempts < 3
        ) {
          window.clearTimeout(catchup);
          catchup = window.setTimeout(refresh, 200 * 2 ** catchupAttempts++);
        }
        if (
          generation === started &&
          error instanceof ApiError &&
          (error.status === 401 || error.status === 403)
        ) {
          denied = true;
          stop();
          void client.invalidateQueries({
            queryKey: currentPlayerQuery.queryKey,
          });
        }
      } finally {
        running = false;
        if (trailing) {
          trailing = false;
          void refresh();
        }
      }
    }

    function connect() {
      if (!active || disabled) return;
      const stream = new EventSource(`/api${competitionHref(id)}/events`);
      source = stream;
      function lost() {
        if (!active || source !== stream) return;
        stream.close();
        source = undefined;
        window.clearTimeout(watchdog);
        setConnected(false);
        void refresh();
        const delay = Math.min(1_000 * 2 ** attempts++, 30_000);
        reconnect = window.setTimeout(
          connect,
          delay * (0.8 + Math.random() * 0.4),
        );
      }
      function heard() {
        if (source !== stream) return;
        window.clearTimeout(watchdog);
        watchdog = window.setTimeout(lost, 40_000);
      }
      stream.addEventListener("ready", () => {
        if (source !== stream) return;
        attempts = 0;
        setConnected(true);
        heard();
        void refresh();
      });
      stream.addEventListener("heartbeat", heard);
      stream.addEventListener("disabled", () => {
        if (source !== stream) return;
        disabled = true;
        stream.close();
        source = undefined;
        window.clearTimeout(watchdog);
      });
      stream.addEventListener(
        "competition-changed",
        (message: MessageEvent<string>) => {
          if (source !== stream) return;
          heard();
          try {
            const { revision } = JSON.parse(message.data);
            const applied =
              client.getQueryData(competitionQuery(id, viewerId).queryKey)
                ?.revision ?? -1;
            if (
              !Number.isSafeInteger(revision) ||
              revision <= Math.max(applied, wanted)
            )
              return;
            wanted = revision;
            noteCompetitionRevision(client, id, viewerId, revision);
            catchupAttempts = 0;
            void refresh();
          } catch {
            // The scheduled snapshot read repairs missed or unusable hints.
          }
        },
      );
      stream.onerror = lost;
      heard();
    }

    function schedulePoll() {
      const started = generation;
      poll = window.setTimeout(
        async () => {
          await refresh();
          if (active && generation === started) schedulePoll();
        },
        27_000 + Math.random() * 6_000,
      );
    }

    function visibility() {
      if (document.visibilityState !== "visible") {
        stop();
        void client.cancelQueries({ queryKey, exact: true });
      } else if (!active && !denied) {
        active = true;
        void refresh();
        schedulePoll();
        connect();
      }
    }

    document.addEventListener("visibilitychange", visibility);
    visibility();
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      stop();
      void client.cancelQueries({ queryKey, exact: true });
    };
  }, [client, id, viewerId, open]);

  return connected;
}
