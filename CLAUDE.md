# Project Context

## Tổng quan
Chrome Extension (Manifest V3) để intercept và modify request body trước khi gửi đến server. Dùng với AdsPower (SunBrowser) antidetect browser.

**Repo:** https://github.com/anhmanh1011/extension_api_godaddy.git

## Kiến trúc

```
modify-api-extension/
├── manifest.json    # MV3, world: "MAIN" cho inject.js
├── config.json      # Rules config (user chỉnh file này)
├── background.js    # Service worker, quản lý config + counters
├── content.js       # ISOLATED world — cầu nối background ↔ inject.js qua CustomEvent
├── inject.js        # MAIN world — override fetch/XHR, modify body
├── popup.html/js/css # UI popup
└── icons/
```

### Luồng hoạt động
1. `background.js` load `config.json`, lưu vào `chrome.storage.local`
2. `content.js` (isolated) lấy config từ background, dispatch CustomEvent cho inject.js
3. `inject.js` (main world) override `fetch`/`XHR`, match URL + method, apply regex find/replace lên body
4. inject.js báo counter về content.js → background qua message

### Tại sao dùng MAIN world?
- webRequest API `requestBody` là read-only → không modify được body qua background
- Content script isolated world không override được fetch/XHR của page
- Inject qua `script.src` hoặc `script.textContent` bị CSP chặn
- `"world": "MAIN"` trong manifest content_scripts bypass CSP hoàn toàn

## Config format

```json
{
  "enabled": true,
  "debug": true,
  "rules": [
    {
      "name": "Rule name",
      "enabled": true,
      "urlPattern": "*://domain.com/path*",
      "method": "POST",
      "modifyRequestBody": [
        {
          "is_simple_match": false,
          "string_match": "regex_pattern",
          "string_replace": "replacement"
        }
      ]
    }
  ]
}
```

- `is_simple_match: true` → `replaceAll` exact string
- `is_simple_match: false` → `new RegExp(pattern, 'g')`
- URL pattern dùng wildcard `*`, cần thêm `*` cuối để match query string

## Build & Deploy

- Build zip: `[IO.Compression.ZipFile]::CreateFromDirectory()` trong PowerShell
- Upload zip vào AdsPower Extension Management → bật toggle → restart profile
- Python command trên máy dev: dùng `py` (không phải `python` hay `python3`)

## Vấn đề đã giải quyết

- MV2 không được SunBrowser hỗ trợ → chuyển MV3
- CSP chặn external + inline script → dùng manifest `"world": "MAIN"`
- URL pattern thiếu `*` cuối → không match URL có query string

## Quy ước

- Code comment bằng tiếng Việt
- Config-driven: user chỉnh `config.json`, không sửa code
- Giao tiếp bằng tiếng Việt
