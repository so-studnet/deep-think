# 設計

## 技術スタック

| 用途 | 使うもの | 理由 |
|---|---|---|
| 画面・サーバー処理 | Next.js 16（App Router）+ TypeScript + Tailwind CSS 4 | 画面と API（採点）を 1 つのプロジェクトで書ける |
| 保存 | localStorage（M1〜）→ Supabase（必要になったら） | まずは無料・設定なしで触れる形に |
| 再生（任意） | YouTube の埋め込みプレーヤー（IFrame Player API）、`<audio>`（LibriVox など）、本文だけならブラウザの Web Speech API | 本文が主役。「音声で聞く」を押したときだけ読み込み、区間だけ再生して終わりで止める |
| 採点 AI | Groq API（OpenAI 互換、既定モデル `llama-3.3-70b-versatile`、`GROQ_MODEL` で変更可） | 無料枠。キーはサーバー側だけで使う |
| 問題の生成 | Claude Code のセッションで YouTube・本から JSON パックを作る（`.claude/skills/deep-think-pack/`） | 追加費用なし |
| テスト | Vitest（純粋関数）、Playwright（画面の確認） | |
| 公開 | Vercel（予定） | |

## データ

- 問題：パック（形式は `docs/pack-format.md`）。同梱のパック（`src/content/packs/`、版権の切れた本など公開してよいもの）と、設定画面で読み込んだパック（localStorage の `deep-think:packs:v1`。YouTube の字幕から作ったものはこちら）を合わせて使う。読み込み時に `parsePack` で検証し、壊れた問題は捨てる
- 区間の調整：localStorage の `deep-think:clip-adjust:v1`（問題 id → 開始・終了のずれ）
- 解答の記録：localStorage の `deep-think:v1`（`{ attempts: Attempt[] }`）。日時は UTC の ISO 文字列で保存し、表示は端末のタイムゾーン。要約・言い換えの解答には AI 採点の結果（`grading`）と問い直し（`followUp`）、採点できなかったときの自己評価（`selfCheck`）を持つ
- 端末の設定：localStorage の `deep-think:settings:v1`（レベル設定・再生速度）

## AI 採点（`/api/grade`）

```
ブラウザ ── POST /api/grade { question, answer, followUp? }
  └─ Route Handler（src/lib/server/grade-handler.ts）
       ├─ GROQ_API_KEY がなければ 503（合言葉などの利用制限はなし。自分専用のため）
       ├─ 問題はブラウザから受け取り parseQuestion で検証する（読み込んだパックはサーバーにないため。本文は 6000 字まで）
       └─ Groq に「要点ごとの判定 + 英語の添削 + 問い直しの質問」を JSON で出させる
            └─ parseGrading で検証（要点を並べ直す、壊れていたら 1 回だけやり直す）
```

- 点数は AI に出させず、要点の判定からアプリで計算する（covered=1、ambiguous=0.5、missing/wrong=0）
- `ambiguous` があるときだけ問い直す。2 回目は最終採点として `ambiguous` を使わせない
- 採点できないとき（未設定・回数制限・通信エラー）は解答例を見せて自己評価に切り替える

## 出題

- レベル：設定が「自動」なら、低いレベルから順に直近 10 回の平均が 80% 以上（8 回以上）で次へ（`src/lib/domain/level.ts`）
- 候補：そのレベルの問題 + 下のレベルの要復習の問題
- 選択肢は問題 id と解答回数を種に並べ替えて表示する（パック側の正解位置の偏りを消す）

## 設計のポイント

- 間違えやすいロジックは `src/lib/domain/` の純粋関数にしてテストする（パックの検証、出題順、今日の集計、保存データの読み込み、声の割り当て）
- 保存は `src/lib/store.ts` の `useSaved` / `update` の裏に隠す。保存先を変えても画面は変えない
- 出題順（`pickNext`）：未回答 → 直近の点数が 80% 未満の問題（古い順）→ 最後に解いたのが古い順。直前の問題は避ける
- 現在時刻は `useNowMinute` から読む（Next.js の事前描画で `new Date()` を使えないため）

## ディレクトリ

```
src/
  app/            画面（/ 練習、/history 履歴、/settings 設定）、api/grade、manifest
  components/     Practice（1 問の流れ）、MediaPlayer（YouTube・音声の区間再生、区間の調整）、Player（読み上げ）、GradingView、History、Settings（パックの読み込み）、TabBar
  content/        問題パック（JSON）と読み込み
  lib/
    domain/       純粋関数と型（テストあり）
    server/       Groq の呼び出しと /api/grade の中身（サーバー専用）
    grade-client.ts  /api/grade の呼び出し
    youtube.ts    IFrame Player API の読み込み
    store.ts      ブラウザ内保存
    speech.ts     読み上げ
    use-now.ts    現在時刻
```

## 再生

- YouTube：埋め込みプレーヤーを表示したまま使う（規約で隠せない）。字幕モジュールは外す（答えが見えるため）。`seekTo(start)` → 再生 → 0.1 秒ごとに現在位置を見て `end` で止める
- 音声：`<audio>` の `currentTime` を start にして再生し、同じく end で止める。シークにはサーバーの Range 対応が要る
- 本文の行は `lineParts`（`src/lib/domain/line-parts.ts`）でト書き `[...]` と言い換えの対象に区切って表示する（ト書きは薄い斜体、対象は黄色）
- 本文の各行に `t` があれば、音声を開いたあと行の ▶ でその文から次の文の頭までを聞き直せる
- 解答の `transcriptShown` は、本文をいつも表示するようになったため常に true（古い記録との互換のため残す）
- 速度は 0.75 / 1 / 1.25（YouTube が 0.25 刻みのため）
