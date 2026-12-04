# 公開の手順（Groq と Vercel）

アプリを Vercel に公開し、スマホのホーム画面から使えるようにするまでの手順です。費用はかかりません（Groq・Vercel とも無料枠）。

> **秘密の値（Groq の API キー・合言葉）は、チャットや GitHub に貼らないでください。** 入れる場所は Vercel の画面と、自分の端末のアプリの設定画面だけです。

## 1. Groq の API キーを作る

1. ブラウザで https://console.groq.com を開き、Google アカウントなどでログイン（アカウント作成）する
2. 左のメニューの **API Keys** → **Create API Key**
3. 名前は `deep-think` など何でもよい。**Submit** を押すとキー（`gsk_` で始まる長い文字列）が一度だけ表示されるので、コピーしてメモ帳などに一時的に貼っておく
4. 左のメニューの **Models**（または Docs の Models のページ）を開き、`llama-3.3-70b-versatile` が一覧にあるか確かめる
   - あれば、そのままで OK
   - なければ（廃止されていたら）、一覧から **大きめで production 扱いのモデル** の ID をメモしておく（手順 3 で `GROQ_MODEL` に入れる）

## 2. 合言葉を決める

公開した URL を知っている人が AI 採点を勝手に使って、無料枠を使い切ってしまうのを防ぐための合言葉です。推測されにくい 16 文字以上の英数字にしてください（例：パスワード管理アプリで生成する）。メモしておきます。

## 3. Vercel で公開する

前提：作業ブランチの内容が GitHub の `main` に入っていること（Pull Request を作ってマージする）。`main` が空のまま読み込むと、Vercel の Application Preset が「Other」になってしまいます。

1. https://vercel.com を開き、**Continue with GitHub** でログイン
2. ダッシュボードの **Add New… → Project**
3. **Import Git Repository** の一覧から `deep-think` の **Import** を押す（出てこないときは **Adjust GitHub App Permissions** からこのリポジトリへのアクセスを許可する）
4. 設定画面で:
   - **Application Preset**：`Next.js` になっていることを確認
   - **Root Directory**：`./` のまま
   - **Environment Variables** を開いて、次を 1 つずつ追加（Key と Value を入れて **Add**）

     | Key | Value | 必須 |
     |---|---|---|
     | `GROQ_API_KEY` | 手順 1 のキー | 必須 |
     | `APP_PASSCODE` | 手順 2 の合言葉 | 必須 |
     | `GROQ_MODEL` | 手順 1 で別のモデルを選んだときだけ、その ID | 任意 |

5. **Deploy** を押す。1〜2 分で完了し、`https://deep-think-xxxx.vercel.app` のような URL が出る
6. 以後は `main` に変更が入るたびに自動で公開し直されます

環境変数を後から変えたときは、**Project → Deployments → 一番上の ⋯ → Redeploy** を押すと反映されます。

## 4. スマホで使う

1. iPhone の Safari で、手順 3 の URL（**Project → Domains** に出ている `xxx.vercel.app`）を開く
2. 下のタブの **設定** → **AI 採点の合言葉** に手順 2 の合言葉を入れて **保存**
3. **練習** に戻って要約の問題を 1 問解き、AI の採点結果が出ることを確かめる
4. 共有ボタン（□↑）→ **ホーム画面に追加** で、アプリのように開けるようになる
5. **▶ 聞く** を押して音が出るか確かめる（マナーモードだと鳴らない端末があります）

PC でも同じ URL を開けば使えます。記録はブラウザごとに保存されるので、スマホと PC では別々の記録になります。

## 困ったとき

| 症状 | 確かめること |
|---|---|
| 「AI 採点が未設定です」と出る | Vercel の `GROQ_API_KEY` が入っているか。入れた後に Redeploy したか |
| 「合言葉が違います」と出る | アプリの設定画面の合言葉と、Vercel の `APP_PASSCODE` が同じか（前後の空白にも注意） |
| 「AI サービスでエラーが起きました」と出る | Groq のキーが有効か（console.groq.com の API Keys）。モデルが廃止されていないか（手順 1-4）。Vercel の **Project → Logs** に詳細が出ます |
| 「利用回数の上限に達しました」と出る | Groq の無料枠の上限。少し待つか、翌日に試す |
| 採点できないとき | 解答例と比べる「自己評価」に切り替わるので、練習は続けられます |
| 音が出ない・声が機械的 | 読み上げは端末の機能です。iPhone は **設定 → アクセシビリティ → 読み上げコンテンツ → 声 → 英語** で高品質な声（拡張）をダウンロードすると改善します |
| Vercel の Preset が Other になる | `main` にまだコードが入っていない。Pull Request をマージしてから読み込み直す |
