/**
 * Background Service Worker — Modify API Request Body Extension
 * Quản lý config, counters, giao tiếp với content script và popup
 * MV3: Service worker có thể bị suspend, dùng chrome.storage để persist state
 */

// === State ===
let config = { enabled: true, debug: false, rules: [] };
let counters = {}; // { ruleName: count }

// === Load Config ===
// Đọc config.json từ extension package
function loadConfig() {
  return fetch(chrome.runtime.getURL('config.json'))
    .then(response => response.json())
    .then(data => {
      config = data;
      // Khởi tạo counters cho mỗi rule (giữ counter cũ nếu có)
      config.rules.forEach(rule => {
        if (!(rule.name in counters)) {
          counters[rule.name] = 0;
        }
      });
      // Lưu config vào storage để persist qua service worker restart
      chrome.storage.local.set({ config, counters });
      log('Config loaded:', config);
      // Gửi config mới cho tất cả tab
      sendConfigToAllTabs();
    })
    .catch(error => {
      console.error('[ModifyAPI] Lỗi load config.json:', error);
    });
}

// === Khôi phục state từ storage (khi service worker restart) ===
function restoreState() {
  return new Promise(resolve => {
    chrome.storage.local.get(['config', 'counters'], result => {
      if (result.config) {
        config = result.config;
        counters = result.counters || {};
        log('State khôi phục từ storage');
        resolve(true);
      } else {
        resolve(false);
      }
    });
  });
}

// === Gửi config cho tất cả tab đang mở ===
function sendConfigToAllTabs() {
  chrome.tabs.query({}, tabs => {
    tabs.forEach(tab => {
      chrome.tabs.sendMessage(tab.id, {
        type: 'CONFIG_UPDATE',
        config: config
      }).catch(() => {
        // Bỏ qua lỗi nếu tab không có content script
      });
    });
  });
}

// === Log helper — chỉ log khi debug=true ===
function log(...args) {
  if (config.debug) {
    console.log('[ModifyAPI]', ...args);
  }
}

// === Xử lý message từ content script và popup ===
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.type) {
    // Content script yêu cầu config
    case 'GET_CONFIG':
      sendResponse({ config: config });
      break;

    // Content script báo đã modify 1 request
    case 'BODY_MODIFIED':
      if (message.ruleName) {
        if (!(message.ruleName in counters)) {
          counters[message.ruleName] = 0;
        }
        counters[message.ruleName]++;
        chrome.storage.local.set({ counters });
        log('Counter tăng:', message.ruleName, '→', counters[message.ruleName]);
      }
      break;

    // Popup yêu cầu trạng thái hiện tại
    case 'GET_STATUS':
      sendResponse({
        config: config,
        counters: counters
      });
      break;

    // Popup toggle bật/tắt toàn cục
    case 'TOGGLE_ENABLED':
      config.enabled = message.enabled;
      chrome.storage.local.set({ config });
      log('Extension', config.enabled ? 'BẬT' : 'TẮT');
      sendConfigToAllTabs();
      break;

    // Popup toggle bật/tắt 1 rule
    case 'TOGGLE_RULE':
      const rule = config.rules.find(r => r.name === message.ruleName);
      if (rule) {
        rule.enabled = message.enabled;
        chrome.storage.local.set({ config });
        log('Rule', rule.name, rule.enabled ? 'BẬT' : 'TẮT');
        sendConfigToAllTabs();
      }
      break;

    // Popup yêu cầu reload config
    case 'RELOAD_CONFIG':
      loadConfig().then(() => {
        sendResponse({ success: true });
      });
      return true; // Giữ sendResponse async

    // Popup yêu cầu reset counters
    case 'RESET_COUNTERS':
      Object.keys(counters).forEach(key => counters[key] = 0);
      chrome.storage.local.set({ counters });
      log('Counters đã reset');
      sendResponse({ success: true });
      break;
  }
  // Trả về true để giữ sendResponse async
  return true;
});

// === Khi content script được inject vào tab mới, gửi config ===
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete') {
    chrome.tabs.sendMessage(tabId, {
      type: 'CONFIG_UPDATE',
      config: config
    }).catch(() => {});
  }
});

// === Khởi động ===
// Thử khôi phục state trước, nếu không có thì load config mới
restoreState().then(restored => {
  if (!restored) {
    loadConfig();
  }
});
console.log('[ModifyAPI] Service worker đã khởi động');
