/**
 * Content Script (ISOLATED World)
 * Giao tiếp giữa background service worker và inject.js (MAIN world)
 * Dùng CustomEvent để truyền data qua 2 world
 */

(function() {
  'use strict';

  // === Lấy config từ background, gửi cho inject.js ===
  chrome.runtime.sendMessage({ type: 'GET_CONFIG' }, function(response) {
    if (response && response.config) {
      window.dispatchEvent(new CustomEvent('__modifyapi_config__', {
        detail: JSON.stringify(response.config)
      }));
    }
  });

  // === Nhận config update từ background → forward cho inject.js ===
  chrome.runtime.onMessage.addListener(function(message) {
    if (message.type === 'CONFIG_UPDATE') {
      window.dispatchEvent(new CustomEvent('__modifyapi_config__', {
        detail: JSON.stringify(message.config)
      }));
    }
  });

  // === Nhận counter update từ inject.js → forward cho background ===
  window.addEventListener('__modifyapi_modified__', function(event) {
    try {
      var data = JSON.parse(event.detail);
      chrome.runtime.sendMessage({
        type: 'BODY_MODIFIED',
        ruleName: data.ruleName
      });
    } catch (e) {}
  });
})();
