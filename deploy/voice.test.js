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
  frames(0.018, 35); // A 700 ms pause between the player name and “one”.
  assert.deepEqual(
    events.map(({ type }) => type),
    ["ready", "speech"],
  );
  frames(0.08, 9);
  frames(0.018, 49);
  assert.equal(events.at(-1).type, "speech");
  frames(0.018, 1);
  frames(0.08, 12);
  frames(0.018, 50);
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

test("the standalone Whisper service transcribes audio and Gemma interprets text with the roster", async () => {
  const clip = Buffer.from(
    "524946462600000057415645666d74201000000001000100803e0000007d00000200100064617461020000000000",
    "hex",
  );
  const players = [
    { id: randomUUID(), name: "V" },
    { id: randomUUID(), name: "Зоруся" },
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
  let transcriptionStatus = 200;
  const env = {
    WHISPER_MODEL: "small",
    WHISPER: {
      async fetch(request) {
        transcripts++;
        assert.equal(
          new URL(request.url).pathname,
          `/${env.WHISPER_MODEL}/transcribe`,
        );
        assert.equal(request.method, "POST");
        assert.equal(request.headers.get("Content-Type"), "audio/wav");
        assert.equal(
          decodeURIComponent(request.headers.get("X-Whisper-Prompt")),
          "V, Зоруся",
        );
        assert.deepEqual(Buffer.from(await request.arrayBuffer()), clip);
        return Response.json(
          { text: transcript },
          { status: transcriptionStatus },
        );
      },
    },
    AI: {
      async run(model, input) {
        interpretations++;
        assert.equal(model, "@cf/google/gemma-4-26b-a4b-it");
        assert.deepEqual(JSON.parse(input.messages[1].content), {
          players,
          transcript,
        });
        assert.match(input.messages[0].content, /English, Ukrainian, or Czech/);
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
    },
  };
  assert.equal(
    (await fetchSpeech(request(players, Buffer.from("invalid")), env)).status,
    400,
  );
  assert.equal(
    (await fetchSpeech(request(players, Buffer.alloc(192045)), env)).status,
    400,
  );
  assert.equal((await fetchSpeech(request([players[0]]), env)).status, 400);
  assert.equal(
    (await fetchSpeech(request([players[0], players[0]]), env)).status,
    400,
  );
  assert.equal(transcripts, 0);
  assert.deepEqual(await (await fetchSpeech(request(), env)).json(), {
    text: transcript,
    command: "point",
    playerId: players[1].id,
  });
  assert.equal(interpretations, 1);

  transcript = "Скасовано!";
  interpretation = { command: "undo", playerId: null };
  env.WHISPER_MODEL = "base";
  assert.deepEqual(await (await fetchSpeech(request(), env)).json(), {
    text: transcript,
    command: "undo",
    playerId: null,
  });
  assert.equal(interpretations, 2);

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
    assert.deepEqual(await (await fetchSpeech(request(), env)).json(), {
      text: transcript,
      command: "none",
      playerId: null,
    });
  }
  const previousInterpretations = interpretations;
  transcriptionStatus = 429;
  assert.equal((await fetchSpeech(request(), env)).status, 429);
  transcriptionStatus = 503;
  assert.equal((await fetchSpeech(request(), env)).status, 503);
  const previousTranscripts = transcripts;
  assert.equal(
    (await fetchSpeech(request(), { ...env, WHISPER_MODEL: "invalid" })).status,
    503,
  );
  assert.equal(transcripts, previousTranscripts);
  assert.equal(interpretations, previousInterpretations);
  transcriptionStatus = 200;
  assert.equal(
    (
      await fetchSpeech(request(), {
        ...env,
        AI: {
          run() {
            throw new Error("offline");
          },
        },
      })
    ).status,
    503,
  );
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
