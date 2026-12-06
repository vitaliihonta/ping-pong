import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { CompetitionVoiceService } from "../apps/backend/dist/competitions/competition-voice.service.js";
import { matchVoiceCommand } from "../apps/backend/dist/competitions/voice-commands.js";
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
  for (let command = 0; command < 2; command++) {
    frames(0.08, 12);
    frames(0.018, 50);
  }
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

test("Whisper transcript matching covers the three command grammars and ambiguous aliases", () => {
  const players = [
    { id: "anna", name: "Anna" },
    { id: "petr", name: "Petr" },
  ];
  for (const [language, phrase] of [
    ["en", "Point for Anna"],
    ["en", "Anna one"],
    ["cs", "Bod pro Annu"],
    ["cs", "Anna jedna"],
  ]) {
    assert.deepEqual(matchVoiceCommand(phrase, language, players, [], false), {
      kind: "point",
      playerId: "anna",
    });
  }
  const ukrainian = [
    { id: "anna", name: "Анна" },
    { id: "maria", name: "Марія" },
  ];
  for (const phrase of ["Бал для Анни", "Анна один"]) {
    assert.deepEqual(matchVoiceCommand(phrase, "uk", ukrainian, [], false), {
      kind: "point",
      playerId: "anna",
    });
  }
  assert.deepEqual(
    matchVoiceCommand("Скасуй бал", "uk", ukrainian, [], false),
    { kind: "undo" },
  );
  assert.deepEqual(
    matchVoiceCommand("Ping Pong, obnov bod!", "cs", players, [], true),
    { kind: "redo" },
  );
  assert.equal(
    matchVoiceCommand("Point for Anna", "en", players, [], true),
    undefined,
  );
  assert.equal(
    matchVoiceCommand("Anna won", "en", players, [], false),
    undefined,
  );
  assert.equal(
    matchVoiceCommand(
      "Point for V",
      "en",
      players,
      players.map(({ id }) => ({ playerId: id, names: "V" })),
      false,
    ),
    undefined,
  );
});

test("private speech gateway accepts bounded PCM WAV and fixes the model and language", async () => {
  const clip = Buffer.from(
    "524946462600000057415645666d74201000000001000100803e0000007d00000200100064617461020000000000",
    "hex",
  );
  const request = (language, audio = clip) =>
    new Request(`http://${speechHostname}/transcribe`, {
      method: "POST",
      body: audio,
      headers: { "Content-Type": "audio/wav", "X-Voice-Language": language },
    });
  let inferences = 0;
  const ai = {
    async run(model, input) {
      inferences++;
      assert.equal(model, "@cf/openai/whisper-large-v3-turbo");
      assert.equal(input.language, "uk");
      assert.equal(input.task, "transcribe");
      assert.equal(input.audio, clip.toString("base64"));
      return { text: "Бал для Анни" };
    },
  };
  assert.equal(
    (await fetchSpeech(request("en", Buffer.from("bad wav")), ai)).status,
    400,
  );
  assert.equal(
    (await fetchSpeech(request("en", Buffer.alloc(192045)), ai)).status,
    400,
  );
  assert.equal((await fetchSpeech(request("fr"), ai)).status, 400);
  assert.equal(inferences, 0);
  assert.deepEqual(await (await fetchSpeech(request("uk"), ai)).json(), {
    text: "Бал для Анни",
  });
  assert.equal(inferences, 1);
  assert.equal(
    (
      await fetchSpeech(request("en"), {
        run() {
          throw new Error("offline");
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
  let transcript = "Point for V";
  let historyVersion = 2;
  let inferences = 0;
  const scope = { actorId, competitionId, gameId, applicationSession };
  const competitions = {
    async voiceGame(caller) {
      assert.equal(caller, actorId);
      return {
        players: [{ id: playerId, name: "Vitali" }],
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
    language: "en",
    preview: true,
    requirePrefix: false,
    aliases: [{ playerId, names: "V" }],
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
  transcript = ".4 V";
  assert.equal(
    (await service.prepare(scope, { ...input, preview: false }, fakeClip))
      .status,
    "unclear",
  );
  transcript = "Undo point";
  historyVersion++;
  assert.equal(
    (await service.prepare(scope, { ...input, preview: false }, fakeClip))
      .status,
    "ineligible",
  );
  transcript = "V one";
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
