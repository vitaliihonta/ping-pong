import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { CompetitionVoiceService } from "../apps/backend/dist/competitions/competition-voice.service.js";
import { fetchSpeech, speechHostname } from "./speech-gateway.js";

test("browser clip segmentation calibrates to steady room noise and keeps listening between commands", async () => {
  const events = [];
  let processor;
  const source = await readFile(
    new URL(
      "../apps/web/src/pages/competitions/model/voice-capture.worklet.js",
      import.meta.url,
    ),
    "utf8",
  );
  runInNewContext(source, {
    sampleRate: 48000,
    AudioWorkletProcessor: class {
      port = {
        postMessage(event) {
          events.push(event);
        },
      };
    },
    registerProcessor(_name, type) {
      processor = new type();
    },
  });
  function frames(level, count) {
    const samples = new Float32Array(960).fill(level);
    for (let frame = 0; frame < count; frame++) processor.process([[samples]]);
  }
  frames(0.018, 50);
  assert.deepEqual(
    events.map(({ type }) => type),
    ["ready"],
  );
  frames(0.08, 12);
  frames(0.018, 49); // A 980 ms pause between the player name and “one”.
  assert.deepEqual(
    events.map(({ type }) => type),
    ["ready", "speech"],
  );
  frames(0.08, 9);
  frames(0.018, 49);
  assert.equal(events.at(-1).type, "speech");
  frames(0.018, 1);
  frames(0.08, 12);
  frames(0.018, 40);
  frames(0.08, 1); // An isolated sound during the end-of-command pause.
  frames(0.018, 8);
  assert.equal(events.at(-1).type, "speech");
  frames(0.018, 1);
  assert.deepEqual(
    events.map(({ type }) => type),
    ["ready", "speech", "clip", "speech", "clip"],
  );
  const { audio } = events[2];
  const wav = new DataView(audio);
  assert.equal(wav.getUint32(24, true), 16000);
  assert.equal(wav.getUint32(40, true), audio.byteLength - 44);
  assert.ok(
    wav.getInt16(44, true) < 1000,
    "clip retains the lead-in before speech",
  );
  assert.ok(audio.byteLength <= 192044);
});

test("Gemma receives the transcript and roster and returns a command with an explicit player ID", async () => {
  const clip = Buffer.from(
    "524946462600000057415645666d74201000000001000100803e0000007d00000200100064617461020000000000",
    "hex",
  );
  const players = [
    { id: randomUUID(), name: "V", aliases: ["Віталій", "Víťa"] },
    { id: randomUUID(), name: "Zorusia", aliases: ["Зоруся", "Zoru"] },
  ];
  const request = (roster = players, audio = clip) =>
    new Request(`http://${speechHostname}/transcribe`, {
      method: "POST",
      body: audio,
      headers: {
        "Content-Type": "audio/wav",
        "X-Voice-Players": encodeURIComponent(JSON.stringify(roster)),
      },
    });
  let transcript = "Бал для Зорусі";
  let interpretation = { command: "point", playerId: players[1].id };
  let transcripts = 0;
  let interpretations = 0;
  let promptPlayers = players;
  const ai = {
    async run(model, input) {
      if (model === "@cf/openai/whisper-large-v3-turbo") {
        transcripts++;
        assert.equal(input.language, undefined);
        assert.equal(
          input.initial_prompt,
          promptPlayers.map(({ name }) => name).join(", "),
        );
        assert.equal(input.audio, clip.toString("base64"));
        return { text: transcript };
      }
      interpretations++;
      assert.equal(model, "@cf/google/gemma-4-26b-a4b-it");
      assert.deepEqual(JSON.parse(input.messages[1].content), {
        players: promptPlayers,
        transcript,
      });
      assert.match(input.messages[0].content, /English, Ukrainian, or Czech/);
      assert.match(
        input.messages[0].content,
        /display names and aliases of both players/,
      );
      assert.deepEqual(input.response_format, { type: "json_object" });
      return {
        choices: [
          {
            message: {
              content:
                typeof interpretation === "string"
                  ? interpretation
                  : JSON.stringify(interpretation),
            },
          },
        ],
      };
    },
  };
  assert.equal(
    (await fetchSpeech(request(players, Buffer.from("invalid")), ai)).status,
    400,
  );
  assert.equal(
    (await fetchSpeech(request(players, Buffer.alloc(192045)), ai)).status,
    400,
  );
  assert.equal((await fetchSpeech(request([players[0]]), ai)).status, 400);
  assert.equal(
    (await fetchSpeech(request([players[0], players[0]]), ai)).status,
    400,
  );
  for (const aliases of [
    null,
    "alias",
    [42],
    [" "],
    ["x".repeat(41)],
    Array(6).fill("alias"),
  ]) {
    assert.equal(
      (await fetchSpeech(request([{ ...players[0], aliases }, players[1]]), ai))
        .status,
      400,
    );
  }
  assert.equal(transcripts, 0);
  assert.deepEqual(await (await fetchSpeech(request(), ai)).json(), {
    text: transcript,
    command: "point",
    playerId: players[1].id,
  });
  assert.equal(interpretations, 1);

  transcript = "Скасуй, будь ласка, попередній бал";
  interpretation = { command: "undo", playerId: null };
  assert.deepEqual(await (await fetchSpeech(request(), ai)).json(), {
    text: transcript,
    command: "undo",
    playerId: null,
  });
  assert.equal(interpretations, 2);

  for (const phrase of ["Point for Zoru.", "Зоруся one!", "Бал для Зоруся"]) {
    transcript = phrase;
    assert.deepEqual(await (await fetchSpeech(request(), ai)).json(), {
      text: phrase,
      command: "point",
      playerId: players[1].id,
    });
  }
  transcript = "Скасовано!";
  assert.equal(
    (await (await fetchSpeech(request(), ai)).json()).command,
    "undo",
  );
  assert.equal(interpretations, 2, "complete commands bypass Gemma");
  transcript = "Скасуй, будь ласка, попередній бал";

  for (const invalid of [
    { command: "point", playerId: randomUUID() },
    { command: "point", playerId: "Zorusia" },
    { command: "point", playerId: null },
    { command: "redo", playerId: null },
    { command: "undo", playerId: players[0].id },
    { command: "point", playerId: players[1].id, score: 2 },
    "A",
    '{"command":"point",',
  ]) {
    interpretation = invalid;
    assert.deepEqual(await (await fetchSpeech(request(), ai)).json(), {
      text: transcript,
      command: "none",
      playerId: null,
    });
  }
  promptPlayers = players.map(({ id, name }) => ({ id, name, aliases: [] }));
  const legacyPlayers = players.map(({ id, name }) => ({ id, name }));
  interpretation = { command: "undo", playerId: null };
  assert.equal(
    (await (await fetchSpeech(request(legacyPlayers), ai)).json()).command,
    "undo",
  );

  promptPlayers = players.map(({ id }, index) => ({
    id,
    name: index === 0 ? "漢".repeat(160) : "字".repeat(160),
    aliases: Array.from({ length: 5 }, (_, i) => `${"漢".repeat(39)}${i}`),
  }));
  assert.ok(encodeURIComponent(JSON.stringify(promptPlayers)).length > 4096);
  assert.equal(
    (await (await fetchSpeech(request(promptPlayers), ai)).json()).command,
    "undo",
  );

  promptPlayers = [
    { ...players[0], name: "Sam", aliases: [...players[0].aliases, "V"] },
    { ...players[1], name: "Sam", aliases: [...players[1].aliases, "V"] },
  ];
  interpretation = { command: "point", playerId: players[1].id };
  const beforeAmbiguous = interpretations;
  for (transcript of ["Point for sam", "Point for V", "Zoru"]) {
    assert.equal(
      (await (await fetchSpeech(request(promptPlayers), ai)).json()).command,
      "none",
    );
  }
  assert.equal(interpretations, beforeAmbiguous, "shared names bypass Gemma");
  promptPlayers[0] = { ...promptPlayers[0], name: "Point for Zoru" };
  transcript = "Point for Zoru";
  assert.equal(
    (await (await fetchSpeech(request(promptPlayers), ai)).json()).command,
    "none",
    "a bare name that is also a complete scoring phrase stays unclear",
  );
  promptPlayers[0] = { ...promptPlayers[0], name: "Sam" };
  transcript = "Point for Zoru";
  assert.equal(
    (await (await fetchSpeech(request(promptPlayers), ai)).json()).playerId,
    players[1].id,
  );
  assert.equal(
    (
      await fetchSpeech(request(), {
        run() {
          throw new Error("offline");
        },
      })
    ).status,
    503,
  );
});

test("recognition diagnostics correlate outcomes without logging speech content", async (t) => {
  const logs = [];
  t.mock.method(console, "info", (entry) => logs.push(JSON.parse(entry)));
  const utteranceId = randomUUID();
  const clip = Buffer.from(
    "524946462600000057415645666d74201000000001000100803e0000007d00000200100064617461020000000000",
    "hex",
  );
  const request = (audio, id = utteranceId) =>
    new Request(`http://${speechHostname}/transcribe`, {
      method: "POST",
      body: audio,
      headers: {
        "Content-Type": "audio/wav",
        "X-Voice-Utterance-Id": id,
        Authorization: "Bearer example-secret",
        "X-Voice-Players": encodeURIComponent(
          JSON.stringify([
            { id: randomUUID(), name: "Anna", aliases: ["spoken alias"] },
            { id: randomUUID(), name: "Oleh", aliases: [] },
          ]),
        ),
      },
    });
  const matched = { run: () => ({ text: "Point for Anna" }) };
  await fetchSpeech(request(clip), matched);
  await fetchSpeech(request(Buffer.from("invalid audio")), matched);
  await fetchSpeech(request(clip), {
    run() {
      throw new Error("raw speech error");
    },
  });
  await fetchSpeech(request(clip, "untrusted diagnostic value"), matched);
  await fetchSpeech(request(clip), { run: () => ({ text: ".4 V" }) });
  assert.deepEqual(
    logs.map(({ outcome }) => outcome),
    ["matched", "invalid_clip", "unavailable", "unclear"],
  );
  for (const log of logs) {
    assert.deepEqual(Object.keys(log).sort(), [
      "elapsedMs",
      "event",
      "outcome",
      "stage",
      "utteranceId",
    ]);
    assert.equal(log.utteranceId, utteranceId);
    assert.equal(log.stage, "recognition");
    assert.ok(log.elapsedMs >= 0);
  }
});

test("voice preparation keeps preview read-only and binds matched commands to the game and caller", async () => {
  const actorId = randomUUID();
  const gameId = randomUUID();
  const competitionId = randomUUID();
  const playerId = randomUUID();
  const applicationSession = randomUUID();
  const saved = new Map();
  let transcript = { text: "Point for Vitali", command: "point", playerId };
  let historyVersion = 2;
  let inferences = 0;
  const scope = { actorId, competitionId, gameId, applicationSession };
  const competitions = {
    async voiceGame(caller) {
      assert.equal(caller, actorId);
      return {
        players: [
          { id: playerId, name: "Vitali" },
          { id: randomUUID(), name: "Sam" },
        ],
        canScore: true,
        historyVersion,
        undo: randomUUID(),
      };
    },
    awardPoint(caller, competition, game, { actionId, playerId: target }) {
      assert.deepEqual(
        [caller, competition, game, target],
        [actorId, competitionId, gameId, playerId],
      );
      saved.set(actionId, target);
      return { body: target, revision: 1 };
    },
  };
  const service = new CompetitionVoiceService(competitions, {
    async transcribe() {
      inferences++;
      return transcript;
    },
  });
  const input = {
    competitionId,
    gameId,
    accountId: actorId,
    historyVersion,
    sessionId: randomUUID(),
    utteranceId: randomUUID(),
    preview: true,
  };
  const fakeClip = Buffer.alloc(46);
  assert.equal(
    (await service.prepare(scope, input, fakeClip)).status,
    "preview",
  );
  assert.throws(() => service.save(scope, input), { status: 409 });
  assert.equal(saved.size, 0);
  await assert.rejects(
    service.prepare({ ...scope, actorId: randomUUID() }, input, fakeClip),
    { status: 403 },
  );
  assert.equal(inferences, 1);
  transcript = { text: ".4 V", command: "none", playerId: null };
  assert.equal(
    (await service.prepare(scope, { ...input, preview: false }, fakeClip))
      .status,
    "unclear",
  );
  transcript = { text: "Canceled", command: "undo", playerId: null };
  historyVersion++;
  assert.equal(
    (await service.prepare(scope, { ...input, preview: false }, fakeClip))
      .status,
    "ineligible",
  );
  transcript = {
    text: "One point for someone else",
    command: "point",
    playerId: randomUUID(),
  };
  assert.equal(
    (await service.prepare(scope, { ...input, preview: false }, fakeClip))
      .status,
    "ineligible",
  );
  assert.throws(() => service.save(scope, input), { status: 409 });

  transcript = { text: "Vitali one", command: "point", playerId };
  assert.equal(
    (await service.prepare(scope, { ...input, preview: false }, fakeClip))
      .status,
    "ready",
  );
  assert.throws(
    () => service.save({ ...scope, applicationSession: randomUUID() }, input),
    { status: 409 },
  );
  assert.deepEqual(service.save(scope, input), service.save(scope, input));
  assert.equal(saved.size, 1);
});
