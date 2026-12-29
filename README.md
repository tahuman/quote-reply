# Quote Reply for AI Chats

[日本語](README.ja.md)

A browser extension (Chrome / Edge, Manifest V3) that lets you reply to AI chat answers with GitHub-style `>` quotes: select part of an answer and it goes into the prompt box as a quote, ready for your reply.

Works on: claude.ai, chatgpt.com, gemini.google.com

![Demo](docs/demo.gif)

Try it in your browser without installing: open `docs/demo.html` (it loads `content.js` directly).

## Usage

1. Select text in an AI answer. A **❝ 引用 (Quote)** button appears.
2. Click it, or press `Alt+Q`. The selection goes into the prompt box as a `> ...` quote, followed by a blank line.
3. Write your reply under it. Quote more passages the same way; each is added to the end.

```markdown
> 計算量は O(n log n) です。

ここは平均ケースの話？

> 関数 foo は配列をソートしてから重複を除去します。

安定ソート？
```

## Install

### From a release zip
1. Download `quote-reply-<version>.zip` and unzip it.
2. Open `chrome://extensions` (or `edge://extensions`) and turn on **Developer mode**.
3. Click **Load unpacked** and choose the unzipped folder.

### From source
Clone this repository and load the repository folder the same way.

## Development

```sh
npm install
npx playwright install chromium
npm test          # end-to-end test on a mock chat page
npm run build     # dist/quote-reply-<version>.zip
```

### Adding a site
- Add its URL to `content_scripts.matches` in `manifest.json`.
- If the prompt box is not found, add a CSS selector to `EDITOR_SELECTORS` in `content.js`. (When no prompt box is found, the text is copied to the clipboard instead.)

### How it works
- The UI lives in a Shadow DOM, so it does not clash with the site's CSS.
- Insertion: `textarea` gets its value through the native setter so React notices. For contenteditable editors (ProseMirror, Quill) a synthetic `paste` event is sent, falling back to `execCommand`.

## Privacy

The extension collects nothing, sends nothing over the network and stores nothing. See [PRIVACY.md](PRIVACY.md).

## Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Disclaimer

This is an independent project and is not affiliated with, endorsed by or sponsored by Anthropic, OpenAI or Google. Product names are used only to describe compatibility.

## License

[MIT](LICENSE)
