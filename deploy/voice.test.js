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

test("the speech gateway auto-detects language and interprets commands using only roster names", async () => {
  const clip = Buffer.from(
    "524946462600000057415645666d74201000000001000100803e0000007d00000200100064617461020000000000",
    "hex",
  );
  const players = ["Anna", "Petr"];
  const request = (names = players, audio = clip) =>
    new Request(`http://${speechHostname}/transcribe`, {
      method: "POST",
      body: audio,
      headers: {
        "Content-Type": "audio/wav",
        "X-Voice-Players": encodeURIComponent(JSON.stringify(names)),
      },
    });
  let transcript = "Bod pro Petra, prosím";
  let label = "B";
  let inferences = 0;
  let interpretations = 0;
  const ai = {
    async run(model, input) {
      if (model === "@cf/openai/whisper-large-v3-turbo") {
        inferences++;
        assert.equal(input.language, undefined);
        assert.equal(input.initial_prompt, "Anna, Petr");
        assert.equal(input.audio, clip.toString("base64"));
        return { text: transcript };
      }
      interpretations++;
      assert.equal(model, "@cf/google/gemma-4-26b-a4b-it");
      assert.deepEqual(JSON.parse(input.messages[1].content), {
        playerA: "Anna",
        playerB: "Petr",
        transcript,
      });
      assert.match(input.messages[0].content, /English, Ukrainian, or Czech/);
      return { choices: [{ message: { content: label } }] };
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
  assert.equal((await fetchSpeech(request(["Anna"]), ai)).status, 400);
  assert.equal(inferences, 0);
  assert.deepEqual(await (await fetchSpeech(request(), ai)).json(), {
    text: transcript,
    intent: "player2",
  });
  assert.equal(interpretations, 1);
  for (const word of ["Canceled.", "Скасовано!", "Zrušeno."]) {
    transcript = word;
    assert.deepEqual(await (await fetchSpeech(request(), ai)).json(), {
      text: word,
      intent: "undo",
    });
  }
  for (const phrase of [
    "Anna",
    ".4 V",
    "redo point",
    "поверни бал",
    "Obnov bod.",
  ]) {
    transcript = phrase;
    assert.deepEqual(await (await fetchSpeech(request(), ai)).json(), {
      text: phrase,
      intent: "none",
    });
  }
  assert.equal(interpretations, 1);
  transcript = "Could you take back the last point?";
  label = "U";
  assert.equal(
    (await (await fetchSpeech(request(), ai)).json()).intent,
    "undo",
  );
  label = "redo";
  assert.equal(
    (await (await fetchSpeech(request(), ai)).json()).intent,
    "none",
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

test("voice preparation keeps preview read-only and binds matched commands to the game and caller", async () => {
  const actorId = randomUUID();
  const gameId = randomUUID();
  const competitionId = randomUUID();
  const playerId = randomUUID();
  const applicationSession = randomUUID();
  const saved = new Map();
  let transcript = { text: "Point for Vitali", intent: "player1" };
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
  transcript = { text: ".4 V", intent: "none" };
  assert.equal(
    (await service.prepare(scope, { ...input, preview: false }, fakeClip))
      .status,
    "unclear",
  );
  transcript = { text: "Canceled", intent: "undo" };
  historyVersion++;
  assert.equal(
    (await service.prepare(scope, { ...input, preview: false }, fakeClip))
      .status,
    "ineligible",
  );
  transcript = { text: "Vitali one", intent: "player1" };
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

test("the game credits Zorusia when the transcript names her and the model returns the organizer's slot", async () => {
  const clip = Buffer.from(
    "524946462600000057415645666d74201000000001000100803e0000007d00000200100064617461020000000000",
    "hex",
  );
  async function replay(text, players = ["V", "Zorusia"], label = "A") {
    const request = new Request(`http://${speechHostname}/transcribe`, {
      method: "POST",
      body: clip,
      headers: {
        "Content-Type": "audio/wav",
        "X-Voice-Players": encodeURIComponent(JSON.stringify(players)),
      },
    });
    const speech = await fetchSpeech(request, {
      async run(model) {
        return model === "@cf/openai/whisper-large-v3-turbo"
          ? { text }
          : { choices: [{ message: { content: label } }] };
      },
    });
    return (await speech.json()).intent;
  }
  assert.equal(await replay("Бал для Зорусі"), "player2");
  assert.equal(await replay("Point for Zorusia"), "player2");
  assert.equal(await replay("Зорусю, один бал"), "player2");
  assert.equal(await replay("Bod v zápase pro Zorusia"), "player2");
  assert.equal(
    await replay("Бал для Зорусі", ["Zorusia", "V"], "B"),
    "player1",
  );
  assert.equal(await replay("Point for V", ["V", "Zorusia"], "B"), "player1");
  assert.equal(await replay("Бал для неї"), "none");
  assert.equal(await replay("Зоруся"), "none");
  assert.equal(await replay("Zorusia just arrived"), "none");
  assert.equal(await replay("Point for someone else"), "none");
  assert.equal(await replay("Point for V and point for Zorusia"), "none");
});
