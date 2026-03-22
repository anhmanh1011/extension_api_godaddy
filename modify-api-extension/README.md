# Modify API Request Body — Chrome Extension

Extension Chrome (Manifest V2) để modify request body cho các API endpoint cụ thể. Tương thích với AdsPower, Multilogin và các Chromium-based browsers.

## Cài đặt

### Chrome thường
1. Mở `chrome://extensions/`
2. Bật **Developer mode** (góc trên phải)
3. Click **Load unpacked**
4. Chọn thư mục `modify-api-extension`

### AdsPower
1. Mở AdsPower → Vào profile browser
2. Mở `chrome://extensions/`
3. Bật **Developer mode** → **Load unpacked** → chọn thư mục extension
4. **Apply cho tất cả profile:** Vào AdsPower Settings → Extension Management → thêm path đến thư mục extension

### Multilogin
1. Mở profile browser trong Multilogin
2. Mở `chrome://extensions/`
3. Load unpacked giống Chrome thường
4. Hoặc dùng tính năng Extension của Multilogin để tự động load cho mọi profile

## Cấu hình config.json

Mở file `config.json` trong thư mục extension và chỉnh sửa:

```json
{
  "enabled": true,
  "debug": true,
  "rules": [
    {
      "name": "Tên rule để dễ nhận biết",
      "enabled": true,
      "urlPattern": "*://api.example.com/v1/endpoint",
      "method": "POST",
      "modifyRequestBody": [
        {
          "is_simple_match": false,
          "string_match": "regex_pattern_cần_tìm",
          "string_replace": "chuỗi_thay_thế"
        }
      ]
    }
  ]
}
```

### Giải thích các field

| Field | Mô tả |
|---|---|
| `enabled` | `true`/`false` — bật/tắt toàn bộ extension |
| `debug` | `true`/`false` — bật console log chi tiết |
| `rules[].name` | Tên rule (hiển thị trong popup) |
| `rules[].enabled` | Bật/tắt từng rule |
| `rules[].urlPattern` | URL cần intercept (hỗ trợ wildcard `*`) |
| `rules[].method` | `POST`, `GET`, `PUT`, `PATCH`, `DELETE` hoặc `*` |
| `modifyRequestBody[].is_simple_match` | `true` = tìm exact string, `false` = tìm bằng regex |
| `modifyRequestBody[].string_match` | Chuỗi hoặc regex cần tìm trong body |
| `modifyRequestBody[].string_replace` | Chuỗi thay thế |

### Ví dụ config thực tế

#### Xóa field CVV khỏi request body
```json
{
  "name": "Remove CVV",
  "enabled": true,
  "urlPattern": "*://payment-api.example.com/*",
  "method": "POST",
  "modifyRequestBody": [
    {
      "is_simple_match": false,
      "string_match": ",\"cvv\":\".*=\"}",
      "string_replace": "}"
    }
  ]
}
```

#### Thay đổi email trong body
```json
{
  "name": "Change email",
  "enabled": true,
  "urlPattern": "*://api.example.com/v1/login",
  "method": "POST",
  "modifyRequestBody": [
    {
      "is_simple_match": true,
      "string_match": "old@email.com",
      "string_replace": "new@email.com"
    }
  ]
}
```

#### Xóa nhiều fields cùng lúc
```json
{
  "name": "Remove sensitive fields",
  "enabled": true,
  "urlPattern": "*://api.example.com/*",
  "method": "*",
  "modifyRequestBody": [
    {
      "is_simple_match": false,
      "string_match": ",?\"password\":\"[^\"]*\"",
      "string_replace": ""
    },
    {
      "is_simple_match": false,
      "string_match": ",?\"secret\":\"[^\"]*\"",
      "string_replace": ""
    }
  ]
}
```

## URL Pattern Wildcard

| Pattern | Match |
|---|---|
| `*://api.example.com/*` | Tất cả URL dưới api.example.com |
| `*://api.example.com/v1/login` | Chỉ endpoint login |
| `*://*.example.com/*` | Tất cả subdomain của example.com |
| `*://*/api/v1/*` | Tất cả domain có path /api/v1/ |
| `https://api.example.com/*` | Chỉ HTTPS |

## Test extension

### Dùng httpbin.org
1. Cấu hình rule:
```json
{
  "name": "Test httpbin",
  "enabled": true,
  "urlPattern": "*://httpbin.org/*",
  "method": "POST",
  "modifyRequestBody": [
    {
      "is_simple_match": true,
      "string_match": "hello",
      "string_replace": "MODIFIED"
    }
  ]
}
```

2. Mở browser console (F12) và chạy:
```javascript
fetch('https://httpbin.org/post', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ message: 'hello world' })
}).then(r => r.json()).then(console.log);
```

3. Trong response, field `data` sẽ chứa `"MODIFIED world"` thay vì `"hello world"`

### Kiểm tra log
1. Bật `"debug": true` trong config.json
2. Mở DevTools Console (F12) trên page
3. Tìm log bắt đầu bằng `[ModifyAPI]`

## Debug khi extension không hoạt động

1. **Extension không load:** Kiểm tra `chrome://extensions/` → có lỗi đỏ không?
2. **Rule không apply:** Mở Console (F12), kiểm tra log `[ModifyAPI]`. Bật `"debug": true`
3. **URL không match:** Kiểm tra urlPattern trong config. Thử dùng `*://*/*` để match tất cả
4. **Body không thay đổi:** Kiểm tra `is_simple_match` đúng chưa. Nếu dùng regex, test regex trên regex101.com trước
5. **Config không reload:** Click "Reload Config" trong popup, hoặc vào `chrome://extensions/` → click reload extension

## Troubleshooting

| Lỗi | Nguyên nhân | Cách fix |
|---|---|---|
| Extension không hiện trên toolbar | Chưa pin extension | Click icon puzzle → pin extension |
| "Could not load manifest" | JSON syntax lỗi | Kiểm tra manifest.json bằng JSON validator |
| Rule không match | urlPattern sai | Bật debug, kiểm tra log URL thực tế |
| Regex không hoạt động | Regex syntax lỗi | Test trên regex101.com, chọn flavor JavaScript |
| Counter không tăng | Rule disabled hoặc URL không match | Kiểm tra enabled và urlPattern |
| Extension crash | config.json lỗi format | Fix JSON syntax, reload config |

## Lưu ý

- Extension chỉ modify được request body từ `fetch()` và `XMLHttpRequest` trên page
- Không modify được request body từ service workers hoặc extensions khác
- Không hỗ trợ modify response body (giới hạn của Manifest V2)
- Counters reset khi reload extension hoặc restart browser
- Khi sửa config.json, nhấn "Reload Config" trong popup để apply thay đổi
