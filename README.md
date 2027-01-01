# Quote Reply for AI Chats

![デモ](docs/demo.gif)

インストールせずに試すなら `docs/demo.html` をブラウザで開いてください（`content.js` を直接読み込みます）。

AIの返答の一部を選択して、GitHub風の `>` 引用で返信できるブラウザ拡張（Chrome / Edge, Manifest V3）です。

対応サイト: claude.ai / chatgpt.com / gemini.google.com / chat.sakana.ai

## 使い方

1. AIの返答のテキストを選択すると、**❝ 引用** ボタンが出ます。
2. ボタンを押すか `Alt+Q` で、選択部分が `> ...` の形で入力欄に入ります（後ろに空行が入ります）。
3. 引用の下に返信を書きます。別の部分も同じように引用でき、入力欄の末尾に追加されます。

```markdown
> 計算量は O(n log n) です。

ここは平均ケースの話？

> 関数 foo は配列をソートしてから重複を除去します。

安定ソート？
```

## インストール

1. `quote-reply-<version>.zip` をダウンロードして展開する（ソースから使う場合はこのリポジトリのフォルダ）
2. `chrome://extensions`（Edge は `edge://extensions`）を開き、右上の「デベロッパーモード」をオンにする
3. 「パッケージ化されていない拡張機能を読み込む」で展開したフォルダを選ぶ

## 開発

```sh
npm install
npx playwright install chromium
npm test          # 模擬チャット画面での E2E テスト
npm run build     # dist/quote-reply-<version>.zip を作成
```

## 他のサイトに対応させるには

- `manifest.json` の `content_scripts.matches` にURLを追加
- 入力欄が見つからない場合は、`content.js` の `EDITOR_SELECTORS` にセレクタを追加
  （見つからないときは、内容をクリップボードにコピーします）

## 仕組み

- UIは Shadow DOM の中にあるので、サイトのCSSと干渉しません
- 挿入: `textarea` には React 対応の value setter を使います。contenteditable（ProseMirror など）には疑似 paste イベントを送り、効かないときは `execCommand` で挿入します

## プライバシー

データの収集・送信・保存は一切しません。詳しくは [PRIVACY.md](PRIVACY.md)。

## コントリビュート

Issue・プルリクエスト歓迎です。[CONTRIBUTING.md](CONTRIBUTING.md) を見てください。

## 免責

本プロジェクトは個人による非公式のもので、Anthropic・OpenAI・Google・Sakana AI とは関係ありません。製品名は対応サイトを示すためだけに使っています。

## ライセンス

[MIT](LICENSE)
