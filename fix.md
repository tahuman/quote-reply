# 修正点メモ

優先度の高い順。

## 1. `.gitignore` がない（対応済み）

`npm install` で `node_modules/`、`npm run build` で `dist/` ができるが、無視する設定がない。`git add .` でどちらもコミットに入ってしまう。

対応: 次の内容で `.gitignore` を作る。

```
node_modules/
dist/
```

## 2. `docs/` に使っていない大きいファイルがある（一部対応済み）

- `docs/demo.mp4`（約630KB）と `docs/screenshot.png`（約230KB）はどこからも参照されていない。
- `docs/demo.gif` も約2.7MB あって大きめ。

対応: 使わないなら消す。GIF は圧縮するか、短くすることを検討する。

結果: `demo.mp4` と `screenshot.png` は削除した。GIF の圧縮は、この環境に ffmpeg・gifsicle などのツールがないため未対応（例: `gifsicle -O3 --lossy=80 --colors 128 docs/demo.gif -o docs/demo.gif`）。

## 3. 他の文書が英語のまま（対応済み）

README は日本語だけにしたが、`CONTRIBUTING.md` と `PRIVACY.md` は英語。

対応: 日本語に揃えるか決める。ただし、Chrome ウェブストアに出すときのプライバシーポリシーは英語の方が通りやすい。

## 4. `content.js:2` のコメントが途中で切れている（対応済み）

```js
// AIの返答を選択 → 「引用」で `> ...` を入力欄へ挿入、
```

「、」で終わっている。文を完結させる。

## 5. `content.js:40` に見えない文字（NBSP）がある（対応済み）

```js
.replace(/ /g, " ")   // 最初の / / の中身は見た目は空白だが NBSP
```

最初の空白は実はノーブレークスペース（U+00A0）。動作は正しいが、見た目では普通の空白と区別できず、エディタの自動整形で壊れるおそれがある。

対応: `.replace(/\u00a0/g, " ")` と書く。

## 6. クリップボードへのコピー失敗を見ていない（対応済み）

入力欄が見つからないとき、`navigator.clipboard?.writeText(text)` の結果を待たずに「クリップボードにコピーしました」と表示している（`content.js` の `insertIntoEditor`）。コピーに失敗しても成功したと表示される。

対応: Promise の結果を待ち、失敗したら別のメッセージを出す。

## 7. README の対応サイト一覧に `chat.openai.com` がない

`manifest.json` の `matches` には `https://chat.openai.com/*` があるが、README の対応サイトには書いていない。

対応: README に追記するか、旧ドメインとして manifest から外す。

動作確認（2027-01-01）: chatgpt.com では動いた。chat.openai.com は今は chatgpt.com に転送されるので、manifest から外してよさそう。

## 8. CLI でも使えるようにする（新機能の案）

今はブラウザ拡張なので、ブラウザのチャット画面でしか使えない。ブラウザの外の AI ツールでも、返答に `>` 引用で返信したい。

使いたいツール:

- **Claude Code**（ターミナル）: 下の CLI コマンドで対応できる。
- **Kiro**（VS Code ベースの IDE）: チャットパネルは IDE の中にあり、ブラウザ拡張は届かない。CLI コマンドとクリップボードを組み合わせるか、VS Code 拡張としてコマンド（例: 「選択範囲を引用としてコピー」）を作る。VS Code 拡張なら Kiro・Cursor・VS Code 本体でも使える可能性がある。

### 案: テキストを `>` 引用に変換するコマンドを作る

```sh
# 標準入力から
echo "計算量は O(n log n) です。" | quote-reply
# > 計算量は O(n log n) です。

# クリップボードの中身を引用に変換して、クリップボードに戻す
quote-reply --clipboard
```

ターミナルで返答の一部をコピー → `quote-reply --clipboard` → 入力欄に貼り付けて返信を書く、という流れで使う。

### 実装メモ

- 引用への変換は `content.js` の `toQuote()` と同じ処理にする。`toQuote()` を別ファイル（例: `lib/quote.js`）に切り出して、拡張と CLI の両方から使うと、変換ルールがずれない。
  - ただし拡張の content script は ES モジュールを読み込めないので、ビルド時に結合するか、同じ関数を持つ形にする必要がある。
- CLI は `bin/quote-reply.js` に作り、`package.json` に `"bin": { "quote-reply": "bin/quote-reply.js" }` を書く。`npm link` か `npx` で使えるようにする。
- クリップボードの読み書きは OS ごとに違う（Linux: `wl-paste`/`wl-copy` か `xclip`、macOS: `pbpaste`/`pbcopy`、Windows: PowerShell の `Get-Clipboard`/`Set-Clipboard`）。外部依存を増やさないなら、まずは標準入力・標準出力だけに対応し、`--clipboard` は後から足す。
- テスト: `toQuote()` の単体テストを足す（空行、3行以上の空行、NBSP、前後の空白など）。
- README に「CLI で使う」の節を追加する。

## 9. Gemini（gemini.google.com）で動かない（対応済み）

「❝ 引用」ボタンが出なかった（2027-01-01 に確認）。Gemini のコンソールで `document.getElementById("quote-reply-host")` が `null` だったので、`content.js` がボタンの部品を付ける前に止まっていた。

原因: Gemini は Trusted Types（CSP の `require-trusted-types-for 'script'`）で `innerHTML` への文字列の代入を禁止している。`root.innerHTML = ...` でエラーになり、スクリプト全体が止まっていた。同じ CSP を付けたテスト用ページで再現した（`This document requires 'TrustedHTML' assignment.`）。

対応: `innerHTML` をやめて、`document.createElement` で `<style>`・ボタン・トーストを組み立てるようにした。`test/e2e.js` に Trusted Types のページでのテストを追加した（修正前のコードでは失敗し、修正後は通る）。

動作確認（2027-01-01）: 修正後、実際の Gemini でボタンが出た。

## 10. Sakana AI（chat.sakana.ai）に対応していない（対応済み）

Sakana AI のチャットでは動かなかった（2027-01-01 に確認）。manifest の `matches` に入っていなかったため。

対応: `https://chat.sakana.ai/*` を manifest の `matches` に足し、README の対応サイトと免責にも書いた。入力欄が見つかるかは未確認。見つからなければ、テキストはクリップボードにコピーされるので、`EDITOR_SELECTORS` にセレクタを足す。

動作確認（2027-01-01）: 拡張は読み込まれるが、文を選択しても「❝ 引用」ボタンが出ない。`Alt+Q` なら引用が入力欄に入る。選択の読み取りと挿入は動いていて、マウスを離したときの処理だけが動いていない。

原因（推定）: サイトが `mouseup` の伝わりを途中で止めていて、`document` で待っていた `content.js` に届いていなかった。

対応: マウス・キーのイベントを `window` のキャプチャ段階で受けるようにし、`pointerup` でも拾うようにした。スクロールしたときはボタンを隠さず、選択範囲に合わせて位置を直すようにした（選択範囲が画面の外に出たら隠す）。`test/e2e.js` に、伝わりを止めるページでのテストを追加した（修正前は失敗、修正後は通る）。

上の修正を入れても出なかった。

本当の原因: マージの途中で、`content.js` に `ensureHost()` を呼ぶ行だけが入り、`ensureHost` の定義が入っていなかった（「Fix v0.2 (#3)」）。ボタンを出す処理とメッセージを出す処理が `ensureHost is not defined` で止まっていた。`Alt+Q` で引用が入ったのは、入力欄に入れた後でエラーになっていたから。Sakana AI に限らず、どのサイトでも起きていた。

対応: `ensureHost` の定義を戻した。`test/e2e.js` で、ページ内のエラー（`pageerror`）もテストの失敗にした。これまではイベントの処理中のエラーがテストに出なかったので、この抜けに気づけなかった。

動作確認（2027-01-02）: 「マージミス (#5)」のマージ後、実際の chat.sakana.ai でボタンが出た。
