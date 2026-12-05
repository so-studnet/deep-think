import { describe, expect, it } from "vitest";
import { parsePack, parseQuestion, parseSource, transcriptText } from "./pack";

const passage = {
  level: "B1",
  genre: "dialogue",
  title: "Lunch",
  situation: "同僚との会話",
  source: { kind: "youtube", videoId: "dQw4w9WgXcQ", start: 10, end: 40, channel: "Ch", videoTitle: "V" },
  lines: [
    { speaker: "Amy", text: "Want to grab lunch?" },
    { speaker: "Ben", text: "Sorry, I have a meeting at noon." },
  ],
  keyPoints: ["Amy invites Ben to lunch", "Ben can't because of a meeting"],
};
const choice = {
  id: "q1",
  passage,
  task: {
    kind: "choice",
    type: "gist",
    question: "Why can't Ben go?",
    options: ["He is sick", "He has a meeting"],
    answerIndex: 1,
    explanation: "meeting at noon",
  },
};

describe("parseQuestion", () => {
  it("正しい選択問題を読む", () => {
    expect(parseQuestion(choice)?.task).toMatchObject({ kind: "choice", answerIndex: 1 });
  });
  it("answerIndex が範囲外なら捨てる", () => {
    expect(parseQuestion({ ...choice, task: { ...choice.task, answerIndex: 2 } })).toBeNull();
  });
  it("選択肢の重複は捨てる", () => {
    expect(parseQuestion({ ...choice, task: { ...choice.task, options: ["a", "a"] } })).toBeNull();
  });
  it("言い換えの対象が本文にない文なら捨てる", () => {
    const q = { id: "q2", passage, task: { kind: "paraphrase", target: "Hello there.", modelAnswer: "Hi." } };
    expect(parseQuestion(q)).toBeNull();
  });
  it("言い換えの対象が本文にあれば読む", () => {
    const q = {
      id: "q2",
      passage,
      task: { kind: "paraphrase", target: "I have a meeting at noon.", modelAnswer: "I'm busy at 12." },
    };
    expect(parseQuestion(q)?.task.kind).toBe("paraphrase");
  });
  it("未知のレベルや空の本文は捨てる", () => {
    expect(parseQuestion({ ...choice, passage: { ...passage, level: "A0" } })).toBeNull();
    expect(parseQuestion({ ...choice, passage: { ...passage, lines: [] } })).toBeNull();
  });
});

describe("parsePack", () => {
  it("壊れた問題と重複 id を捨てて数える", () => {
    const r = parsePack({
      version: 1,
      id: "p",
      title: "P",
      questions: [choice, { ...choice }, { id: "bad" }],
    });
    expect(r.pack?.questions).toHaveLength(1);
    expect(r.skipped).toBe(2);
    expect(r.skippedIds).toEqual(["q1", "bad"]);
  });
  it("版が違えば null", () => {
    expect(parsePack({ version: 2, id: "p", title: "P", questions: [] }).pack).toBeNull();
  });
});

describe("transcriptText", () => {
  it("話し手付きで連結する", () => {
    expect(transcriptText(parseQuestion(choice)!.passage)).toBe(
      "Amy: Want to grab lunch?\nBen: Sorry, I have a meeting at noon.",
    );
  });
});

describe("parseSource", () => {
  const yt = { kind: "youtube", videoId: "dQw4w9WgXcQ", start: 10, end: 40, channel: "Ch", videoTitle: "V" };
  it("YouTube・音声・本文のみを読む", () => {
    expect(parseSource(yt)?.kind).toBe("youtube");
    expect(parseSource({ kind: "audio", url: "https://archive.org/a.mp3", start: 0, end: 30, credit: "LibriVox" })?.kind).toBe("audio");
    expect(parseSource({ kind: "text" })).toEqual({ kind: "text" });
  });
  it("区間がおかしい・長すぎるものは捨てる", () => {
    expect(parseSource({ ...yt, end: 10 })).toBeNull();
    expect(parseSource({ ...yt, start: -1 })).toBeNull();
    expect(parseSource({ ...yt, end: 700 })).toBeNull();
  });
  it("動画 ID の形・URL の形を確かめる", () => {
    expect(parseSource({ ...yt, videoId: "short" })).toBeNull();
    expect(parseSource({ kind: "audio", url: "http://x/a.mp3", start: 0, end: 3, credit: "c" })).toBeNull();
  });
});

describe("parseQuestion（本と時刻）", () => {
  it("行の時刻と書誌情報を読み、壊れていたら捨てる", () => {
    const q = parseQuestion({
      ...choice,
      passage: { ...passage, lines: [{ text: "Hi.", t: 12.5 }], work: { title: "Book", author: "A", year: 1925 } },
    });
    expect(q?.passage.lines[0].t).toBe(12.5);
    expect(q?.passage.work?.year).toBe(1925);
    expect(parseQuestion({ ...choice, passage: { ...passage, lines: [{ text: "Hi.", t: -1 }] } })).toBeNull();
    expect(parseQuestion({ ...choice, passage: { ...passage, work: { title: "B" } } })).toBeNull();
  });
  it("source がなければ捨てる", () => {
    expect(parseQuestion({ ...choice, passage: { ...passage, source: undefined } })).toBeNull();
  });
});
