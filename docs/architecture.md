# 設計

## 技術スタック

| 用途 | 使うもの | 理由 |
|---|---|---|
| 画面・サーバー処理 | Next.js 16（App Router）+ TypeScript + Tailwind CSS 4 | 画面と API（採点）を 1 つのプロジェクトで書ける |
| 保存 | localStorage（M1〜）→ Supabase（必要になったら） | まずは無料・設定なしで触れる形に |
| 読み上げ | ブラウザの Web Speech API | 無料。声の質は端末しだい |
| 採点 AI | Groq API（M2〜）| 無料枠。キーはサーバー側だけで使う |
| 問題の生成 | Claude Code のセッションで JSON パックを作る | 追加費用なし |
| テスト | Vitest（純粋関数）、Playwright（画面の確認） | |
| 公開 | Vercel（予定） | |

## データ

- 問題：`src/content/packs/*.json`。形は `src/lib/domain/types.ts` の `Pack`。読み込み時に `parsePack` で検証し、壊れた問題は捨てる
- 解答の記録：localStorage の `deep-think:v1`（`{ attempts: Attempt[] }`）。日時は UTC の ISO 文字列で保存し、表示は端末のタイムゾーン

## 設計のポイント

- 間違えやすいロジックは `src/lib/domain/` の純粋関数にしてテストする（パックの検証、出題順、今日の集計、保存データの読み込み、声の割り当て）
- 保存は `src/lib/store.ts` の `useSaved` / `update` の裏に隠す。保存先を変えても画面は変えない
- 出題順（`pickNext`）：未回答 → 直近が不正解・自己評価「一部」「できなかった」の問題（古い順）→ 最後に解いたのが古い順。直前の問題は避ける
- 現在時刻は `useNowMinute` から読む（Next.js の事前描画で `new Date()` を使えないため）

## ディレクトリ

```
src/
  app/            画面（page.tsx は Practice を出すだけ）
  components/     Practice（1 問の流れ）、Player（読み上げ）
  content/        問題パック（JSON）と読み込み
  lib/
    domain/       純粋関数と型（テストあり）
    store.ts      ブラウザ内保存
    speech.ts     読み上げ
    use-now.ts    現在時刻
```
