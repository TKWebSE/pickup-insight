# Pickup Insight • Android 試用版

**架空データ専用です。実名や実際の会話、親密な情報を入力しないでください。** 人物・話題・活動・レビュー・共通知識はすべてメモリ上の模擬データです。再読み込み・プロセス終了で消えます。ホームに移動しただけでは残る場合があります。

## 使い方

1. Android 8 以上と更新済みの Android System WebView を用意します。本人用 Library の `PickupInsight-0.1.0-trial.apk` を SHA-256 照合後、標準インストーラで確認してください。必要な場合に限って提供元を一時許可し、導入後は元に戻してください。
2. 「Pickup Insight 試用版」を起動して「人物」を押し、架空の呼び名を入力して「人物を追加」を押します。
3. 「会話」で架空サンプルの話題と時間を確認します。グラフは自分の会話の手応えを表示します。相手の意思の判定には使えません。
4. 「分析」では期間を絞って活動数、自己目標の達成率、費用を確認できます。初期サンプルは活動1件、総費用850円です。

## 実行画面

Android 15 エミュレーターで起動し、Demo77 を追加して会話と分析に移動しました。

| 初期画面 | 人物追加後 | 会話 | 分析 |
|---|---|---|---|
| ![試用表示](home.webp) | ![架空人物の追加](added.webp) | ![話題のタイムライン](topics.webp) | ![費用と達成率](overview.webp) |

<details><summary>同じソースをPC Chromiumで表示した画面</summary>

![PC分析画面](desktop.webp)

</details>

## 隔離と検証

- 試用 ID は `io.github.tkwebse.pickupinsight.trial`、0.1.0-trial（1）。正式版は未設定。使い捨てデバッグ署名のため別ビルドで上書き更新できません。既存アプリを消す必要はありません。
- [ビルド](build-trial.sh) は index.html、style.css、app.mjs、model.mjs、chart.mjs だけを同梱し、元ファイルとバイト比較します。WebView のローカル応答、ネットワーク禁止、ファイル・コンテンツアクセス禁止、バックアップ無効、権限要求なし。Google Sheets、認証、録音、外部AI、永続化は未接続です。
- 採用アイコンは Android ランチャーに使用。Web 画面の PI 表示はベースコミットのままです。別 PR #12 が統合される場合、ヘッダー用の icons/app.png を許可リストと同梱検査に追加して再撮影してください。
- JDK、SDK 35、Build Tools 35.0.0、zip、OpenSSL を用意し ANDROID_HOME を設定してルートから `bash android-trial/build-trial.sh`。Web 回帰試験は既存の `node --test` と `python smoke_test.py` を使用します。
- [CI](../.github/workflows/android-trial.yml) は変更対象の PR で試用版をビルドし、[固定契約](https://github.com/TKWebSE/DeployDock/tree/80aa01557404ed36aa1b9f9cdba100a32f72efd3) と Android 15 の [操作テスト](trial-smoke.py) を実行します。正式証明書のゼロ列は合成比較用です。正式署名の照合・配布承認には使えません。通常の CI に保存するのは試験画面だけです。
- 実機のキーボード・端末差、正式鍵による更新、本人限定配布は未検証です。
