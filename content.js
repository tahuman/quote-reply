// Quote Reply for AI Chats
// AIの返答を選択 → 「引用」で `> ...` を入力欄へ挿入する。
(() => {
  "use strict";
  if (window.__quoteReplyLoaded) return;
  window.__quoteReplyLoaded = true;

  // ---- 入力欄の検出 -------------------------------------------------------
  const EDITOR_SELECTORS = [
    'div.ProseMirror[contenteditable="true"]', // claude.ai
    "#prompt-textarea",                          // chatgpt.com
    "rich-textarea .ql-editor",                  // gemini
    'div[contenteditable="true"][role="textbox"]',
    "textarea",
  ];

  function isVisible(el) {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  function findEditor() {
    for (const sel of EDITOR_SELECTORS) {
      const list = [...document.querySelectorAll(sel)].filter(isVisible);
      if (list.length) return list[list.length - 1];
    }
    return null;
  }

  function isInEditable(node) {
    const el = node && (node.nodeType === 1 ? node : node.parentElement);
    if (!el) return false;
    return !!el.closest('textarea, input, [contenteditable="true"], [contenteditable=""]');
  }

  // ---- テキスト整形 -------------------------------------------------------
  function toQuote(text) {
    const lines = text
      .replace(/\r\n?/g, "\n")
      .replace(/\u00a0/g, " ")
      .trim()
      .replace(/\n{3,}/g, "\n\n")
      .split("\n");
    return lines.map((l) => (l.trim() ? `> ${l.trimEnd()}` : ">")).join("\n");
  }

  // ---- 入力欄への挿入 -----------------------------------------------------
  function placeCaretAtEnd(el) {
    el.focus();
    const sel = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false);
    sel.removeAllRanges();
    sel.addRange(range);
  }

  function insertIntoEditor(text) {
    const editor = findEditor();
    if (!editor) {
      const copy = navigator.clipboard
        ? navigator.clipboard.writeText(text)
        : Promise.reject(new Error("clipboard API unavailable"));
      copy.then(
        () => toast("入力欄が見つからないのでクリップボードにコピーしました"),
        () => toast("入力欄が見つからず、クリップボードへのコピーにも失敗しました")
      );
      return false;
    }

    if (editor.tagName === "TEXTAREA" || editor.tagName === "INPUT") {
      const proto = editor.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, "value").set;
      const cur = editor.value;
      const next = cur.trim() ? `${cur.replace(/\s+$/, "")}\n\n${text}\n\n` : `${text}\n\n`;
      setter.call(editor, next); // React 管理の textarea でも反映させる
      editor.dispatchEvent(new Event("input", { bubbles: true }));
      editor.focus();
      editor.setSelectionRange(next.length, next.length);
      return true;
    }

    // contenteditable (ProseMirror / Quill など)
    placeCaretAtEnd(editor);
    // 前後に空行を入れて、既存テキストや後から打つ文が引用に吸収されないようにする
    const payload = (editor.textContent.trim() ? "\n\n" : "") + text + "\n\n";

    // 1) 疑似ペースト: ProseMirror / Quill はこれで段落を正しく作る
    const dt = new DataTransfer();
    dt.setData("text/plain", payload);
    const before = editor.innerText;
    const ev = new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true });
    editor.dispatchEvent(ev);
    if (ev.defaultPrevented || editor.innerText !== before) return true;

    // 2) フォールバック: 1 行ずつ挿入し、改行は <br> にする
    payload.split("\n").forEach((line, i) => {
      if (i > 0) document.execCommand("insertLineBreak");
      if (line) document.execCommand("insertText", false, line);
    });
    return true;
  }

  // ---- UI (Shadow DOM でページの CSS と隔離) ------------------------------
  let current = null; // { text, range }

  const host = document.createElement("div");
  host.id = "quote-reply-host";
  host.style.cssText = "all:initial;position:fixed;top:0;left:0;z-index:2147483647;";
  const root = host.attachShadow({ mode: "open" });
  // innerHTML は使わない: Gemini などは Trusted Types で innerHTML への代入を禁止している
  const el = (tag, props = {}, children = []) => {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...children);
    return e;
  };
  const style = el("style", {
    textContent: `
    :host{all:initial}
    *{box-sizing:border-box;font-family:system-ui,-apple-system,"Segoe UI","Hiragino Sans",sans-serif;font-size:13px}
    .hidden{display:none!important}
    .toolbar{position:fixed;display:flex;padding:3px;border-radius:8px;background:#1f2328;box-shadow:0 4px 14px rgba(0,0,0,.25)}
    .toolbar button{all:unset;cursor:pointer;color:#fff;padding:5px 9px;border-radius:6px;white-space:nowrap}
    .toolbar button:hover{background:#3d444d}
    .toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#1f2328;color:#fff;padding:8px 14px;border-radius:8px}`,
  });
  const quoteBtn = el("button", { title: "引用して入力欄へ (Alt+Q)", textContent: "❝ 引用" });
  quoteBtn.dataset.act = "quote";
  const toolbar = el("div", { className: "toolbar hidden" }, [quoteBtn]);
  const toastEl = el("div", { className: "toast hidden" });
  root.append(style, toolbar, toastEl);
  // ページ全体を描き直すサイトでは host が外されることがあるので、表示の前に付け直す
  const ensureHost = () => {
    if (!host.isConnected) document.documentElement.appendChild(host);
  };
  ensureHost();

  let toastTimer;
  function toast(msg) {
    toastEl.textContent = msg;
    ensureHost();
    toastEl.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.add("hidden"), 2200);
  }

  // ---- 選択の検出 ---------------------------------------------------------
  function readSelection() {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) return null;
    const text = sel.toString();
    if (!text.trim()) return null;
    const range = sel.getRangeAt(0);
    if (isInEditable(range.commonAncestorContainer)) return null;
    return { text, range: range.cloneRange() };
  }

  function updateToolbar() {
    const s = readSelection();
    if (!s) {
      toolbar.classList.add("hidden");
      return;
    }
    current = s;
    const rects = s.range.getClientRects();
    const last = rects[rects.length - 1] || s.range.getBoundingClientRect();
    if (last.bottom < 0 || last.top > innerHeight) {
      toolbar.classList.add("hidden"); // 選択範囲が画面の外に出た
      return;
    }
    ensureHost();
    toolbar.classList.remove("hidden");
    const w = toolbar.offsetWidth, h = toolbar.offsetHeight;
    let top = last.bottom + 8;
    if (top + h > innerHeight - 8) top = last.top - h - 8;
    toolbar.style.top = `${Math.max(8, top)}px`;
    toolbar.style.left = `${Math.min(Math.max(8, last.right - w / 2), innerWidth - w - 8)}px`;
  }

  const fromUs = (e) => e.composedPath().includes(host);

  // window のキャプチャ段階で受ける: サイトが途中でイベントの伝わりを止めても届くように
  // （chat.sakana.ai では document で待っていると mouseup が届かなかった）
  const onRelease = (e) => {
    if (fromUs(e)) return;
    setTimeout(updateToolbar, 0);
  };
  window.addEventListener("mouseup", onRelease, true);
  window.addEventListener("pointerup", onRelease, true);
  window.addEventListener(
    "keyup",
    (e) => {
      if (e.shiftKey || e.key === "Shift") setTimeout(updateToolbar, 0);
    },
    true
  );
  window.addEventListener(
    "pointerdown",
    (e) => {
      if (fromUs(e)) return;
      toolbar.classList.add("hidden");
    },
    true
  );
  // スクロールしたら隠すのではなく、選択範囲に合わせて位置を直す
  let scrollRaf = 0;
  window.addEventListener(
    "scroll",
    () => {
      if (toolbar.classList.contains("hidden") || scrollRaf) return;
      scrollRaf = requestAnimationFrame(() => {
        scrollRaf = 0;
        updateToolbar();
      });
    },
    true
  );

  // ツールバーのクリックで選択が消えないように
  toolbar.addEventListener("mousedown", (e) => e.preventDefault());

  // ---- 引用 ---------------------------------------------------------------
  function doQuote(s = current) {
    if (!s) return;
    toolbar.classList.add("hidden");
    window.getSelection().removeAllRanges();
    current = null;
    if (insertIntoEditor(toQuote(s.text))) toast("引用を入力欄に挿入しました");
  }

  root.addEventListener("click", (e) => {
    if (e.target.closest?.("[data-act=quote]")) doQuote();
  });

  // Alt+Q: 選択部分をそのまま引用
  document.addEventListener(
    "keydown",
    (e) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.code !== "KeyQ") return;
      const s = readSelection();
      if (!s) return;
      e.preventDefault();
      doQuote(s);
    },
    true
  );
})();
