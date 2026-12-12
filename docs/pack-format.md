# パックの形式

問題のパックは 1 つの JSON ファイル。アプリの **設定 → パック** で読み込む（同じ `id` のパックは置き換わる）。検証は `src/lib/domain/pack.ts` の `parsePack`。形式の正しくない問題は読み飛ばし、id を画面に出す。

```jsonc
{
  "version": 1,
  "id": "2026-12-week1",          // パックの id。週ごとのパックは YYYY-MM-weekN
  "title": "2026年12月 第1週",
  "questions": [ /* Question の配列 */ ]
}
```

## Question

```jsonc
{
  "id": "2026-12-week1-yt3-q1",   // すべてのパックを通して一意。記録はこの id で残る
  "passage": {
    "level": "B2",                // B1 | B2 | C1 | C2
    "genre": "dialogue",          // dialogue | monologue | narration | voicemail | announcement
    "title": "Why cats run the internet",
    "situation": "2 人の YouTuber の雑談",   // 日本語。本文の上に出す
    "source": { /* 下の Source */ },
    "work": { /* 本のときだけ。下の Work */ },
    "lines": [
      { "speaker": "Ann", "text": "So here's the thing.", "t": 83.2 }
      // speaker は会話のときだけ。t は動画・音声の中でその文が始まる秒（あれば文ごとに聞き直せる）
    ],
    "keyPoints": ["...", "..."]   // 英語。内容の要点 3〜4 個（履歴・振り返り用）
  },
  "task": { /* 下の Task */ }
}
```

## Source

| kind | 項目 | 説明 |
|---|---|---|
| `youtube` | `videoId`（11 文字）、`start`、`end`（秒、小数可）、`channel`、`videoTitle` | 埋め込みプレーヤーで start〜end を再生。区間は 600 秒まで |
| `audio` | `url`（https）、`start`、`end`、`credit` | 音声ファイル（LibriVox の mp3 など）の start〜end を再生。サーバーが Range に対応している必要がある（archive.org は対応） |
| `text` | なし | 本文だけ（音声のない本など）。聞きたいときはブラウザの読み上げで再生する |

## Work（本のとき）

`title`、`author`、`year`（任意）、`textUrl`（任意、https。Project Gutenberg のページなど）

## Task

| kind | 項目 |
|---|---|
| `summary` | `modelAnswer`（今は作らない） |
| `paraphrase` | `target`（直訳できない表現。本文の語句をそのまま）、`modelAnswer`（その場面での意味を表す言い換え） |
| `choice` | `type`、`question`、`options`（2〜4 個、重複なし）、`answerIndex`、`explanation`（日本語） |

`choice` の `type`：`gist`（要点）・`detail`（細部）・`intent`（意図）・`attitude`（態度・気持ち）・`implication`（言外の意味）・`vocab`（語の意味）・`next`（次のひと言）

選択肢は画面で並べ替えて出すので、`answerIndex` の位置は気にしなくてよい。
