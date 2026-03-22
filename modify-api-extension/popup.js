/**
 * Popup Script — Modify API Request Body Extension
 * Hiển thị trạng thái, rules, counters và các nút điều khiển
 */

const globalToggle = document.getElementById('globalToggle');
const rulesList = document.getElementById('rulesList');
const btnReload = document.getElementById('btnReload');
const btnReset = document.getElementById('btnReset');

// === Load trạng thái từ background ===
function loadStatus() {
  chrome.runtime.sendMessage({ type: 'GET_STATUS' }, response => {
    if (!response) return;

    const { config, counters } = response;

    // Cập nhật toggle toàn cục
    globalToggle.checked = config.enabled;

    // Render danh sách rules
    renderRules(config.rules, counters);
  });
}

// === Render danh sách rules ===
function renderRules(rules, counters) {
  if (!rules || rules.length === 0) {
    rulesList.innerHTML = '<div class="empty">Chưa có rule nào trong config.json</div>';
    return;
  }

  rulesList.innerHTML = rules.map(rule => `
    <div class="rule-item">
      <div class="rule-info">
        <div class="rule-name">${escapeHtml(rule.name)}</div>
        <div class="rule-url">${escapeHtml(rule.urlPattern || '')}</div>
      </div>
      <span class="rule-counter">${counters[rule.name] || 0}</span>
      <label class="switch">
        <input type="checkbox" data-rule="${escapeHtml(rule.name)}"
               ${rule.enabled ? 'checked' : ''}>
        <span class="slider"></span>
      </label>
    </div>
  `).join('');

  // Gắn event cho toggle từng rule
  rulesList.querySelectorAll('input[data-rule]').forEach(input => {
    input.addEventListener('change', () => {
      chrome.runtime.sendMessage({
        type: 'TOGGLE_RULE',
        ruleName: input.dataset.rule,
        enabled: input.checked
      });
    });
  });
}

// === Escape HTML để tránh XSS ===
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// === Toggle bật/tắt toàn cục ===
globalToggle.addEventListener('change', () => {
  chrome.runtime.sendMessage({
    type: 'TOGGLE_ENABLED',
    enabled: globalToggle.checked
  });
});

// === Reload Config ===
btnReload.addEventListener('click', () => {
  btnReload.textContent = 'Reloading...';
  chrome.runtime.sendMessage({ type: 'RELOAD_CONFIG' }, () => {
    setTimeout(() => {
      btnReload.textContent = 'Reload Config';
      loadStatus();
    }, 500);
  });
});

// === Reset Counters ===
btnReset.addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: 'RESET_COUNTERS' }, () => {
    loadStatus();
  });
});

// === Khởi động ===
loadStatus();

// Auto refresh mỗi 2 giây để cập nhật counters
setInterval(loadStatus, 2000);
