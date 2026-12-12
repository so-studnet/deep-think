# Deep Think

短めの英文を読んで、選択問題と表現の言い換えを解く自分用の英語学習アプリ（音声はおまけ）。

@AGENTS.md

## ドキュメント

- `docs/requirements.md` 要件 / `docs/architecture.md` 設計 / `docs/roadmap.md` 進み具合 / `docs/setup.md` 公開手順（利用者向け）
- 仕様や構成を変えたら docs も更新する

## 開発ルール

- 利用者への返答・報告・質問はすべて日本語で書く（コード・コミットメッセージ・問題文は除く）
- 間違えやすいロジックは `src/lib/domain/` の純粋関数にし、Vitest でテストする
- 日時は UTC の ISO 文字列で保存し、表示は端末のタイムゾーン
- UI の文言は日本語、問題文・選択肢は英語
- スマホ優先（片手で押せる大きさ）、PC でも中央寄せで使える
- 秘密の値（Groq の API キーなど）はコミットしない。`.env.local` と Vercel の環境変数に入れる
- 費用は無料で運用する。有料のサービスを足すときは必ず相談する

## コミット前のチェック

`npm run check`（テスト・lint・型チェック・ビルド）

## 問題パック

- 作るときはプロジェクトのスキル `.claude/skills/deep-think-pack/SKILL.md` に従う。形式は `docs/pack-format.md`
- YouTube の字幕から作ったパックはコミットしない（リポジトリは公開）。版権の切れた本のパックだけ `src/content/packs/` に置き、`src/content/index.ts` の `RAW_PACKS` に足す
- 使った素材は `docs/used-sources.md` に記録する
