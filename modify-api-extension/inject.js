/**
 * Inject Script (MAIN World) — chạy qua manifest "world": "MAIN"
 * Override fetch/XHR để modify request body theo config rules
 * Không bị CSP chặn vì load qua manifest content_scripts
 */

(function() {
  'use strict';

  var config = { enabled: false, debug: false, rules: [] };

  function log() {
    if (config.debug) {
      var args = ['[ModifyAPI]'];
      for (var i = 0; i < arguments.length; i++) args.push(arguments[i]);
      console.log.apply(console, args);
    }
  }

  // === Nhận config từ content.js (ISOLATED world) qua CustomEvent ===
  window.addEventListener('__modifyapi_config__', function(event) {
    try {
      config = JSON.parse(event.detail);
      log('Config received:', config.rules.length, 'rules');
    } catch (e) {}
  });

  // === Convert wildcard thành regex ===
  function wildcardToRegex(pattern) {
    var escaped = pattern
      .replace(/[.+^${}()|[\]\\]/g, '\\$&')
      .replace(/\*/g, '.*')
      .replace(/\?/g, '.');
    return new RegExp('^' + escaped + '$', 'i');
  }

  function isUrlMatch(url, pattern) {
    try { return wildcardToRegex(pattern).test(url); }
    catch (e) { return false; }
  }

  function isMethodMatch(requestMethod, ruleMethod) {
    if (!ruleMethod || ruleMethod === '*') return true;
    return requestMethod.toUpperCase() === ruleMethod.toUpperCase();
  }

  function findMatchingRules(url, method) {
    if (!config.enabled) return [];
    return config.rules.filter(function(rule) {
      if (!rule.enabled) return false;
      if (!rule.modifyRequestBody || rule.modifyRequestBody.length === 0) return false;
      if (!isUrlMatch(url, rule.urlPattern)) return false;
      if (!isMethodMatch(method, rule.method)) return false;
      return true;
    });
  }

  function modifyBody(body, rules, url) {
    if (typeof body !== 'string') return body;
    var modified = body;

    rules.forEach(function(rule) {
      rule.modifyRequestBody.forEach(function(entry) {
        try {
          var newBody;
          if (entry.is_simple_match) {
            newBody = modified.split(entry.string_match).join(entry.string_replace);
          } else {
            newBody = modified.replace(new RegExp(entry.string_match, 'g'), entry.string_replace);
          }
          if (newBody !== modified) {
            log('Rule:', rule.name, '| URL:', url);
            log('Match:', entry.string_match);
            log('Body CU:', modified.substring(0, 500));
            log('Body MOI:', newBody.substring(0, 500));
            modified = newBody;
            // Báo content.js tăng counter
            window.dispatchEvent(new CustomEvent('__modifyapi_modified__', {
              detail: JSON.stringify({ ruleName: rule.name })
            }));
          }
        } catch (e) {
          console.error('[ModifyAPI] Regex error:', rule.name, e.message);
        }
      });
    });
    return modified;
  }

  // === Override fetch ===
  var originalFetch = window.fetch;
  window.fetch = function(input, init) {
    try {
      var url, method;
      if (input instanceof Request) {
        url = input.url;
        method = input.method || 'GET';
      } else {
        url = String(input);
        method = (init && init.method) || 'GET';
      }

      // Log mọi request POST để debug
      if (method === 'POST' || method === 'PUT' || method === 'PATCH') {
        console.log('[ModifyAPI] Fetch detected:', method, url);
      }

      var matchingRules = findMatchingRules(url, method);
      if (matchingRules.length === 0) {
        if (method === 'POST') {
          console.log('[ModifyAPI] No matching rules for:', url);
          // Log tất cả rules để so sánh
          config.rules.forEach(function(r) {
            console.log('[ModifyAPI]   Rule:', r.name, '| Pattern:', r.urlPattern, '| Enabled:', r.enabled);
          });
        }
        return originalFetch.apply(this, arguments);
      }

      log('Intercepted fetch:', method, url, '- MATCHED', matchingRules.length, 'rules');

      if (init && init.body && typeof init.body === 'string') {
        var newInit = {};
        for (var k in init) newInit[k] = init[k];
        newInit.body = modifyBody(init.body, matchingRules, url);
        return originalFetch.call(this, input, newInit);
      } else if (input instanceof Request) {
        var self = this;
        return input.text().then(function(bodyText) {
          if (bodyText) {
            var ni = {};
            if (init) { for (var k2 in init) ni[k2] = init[k2]; }
            ni.method = method;
            ni.body = modifyBody(bodyText, matchingRules, url);
            if (!ni.headers && input.headers) ni.headers = input.headers;
            return originalFetch.call(self, url, ni);
          }
          return originalFetch.call(self, input, init);
        });
      }
    } catch (e) {
      console.error('[ModifyAPI] Fetch error:', e);
    }
    return originalFetch.apply(this, arguments);
  };

  // === Override XMLHttpRequest ===
  var originalXHROpen = XMLHttpRequest.prototype.open;
  var originalXHRSend = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function(method, url) {
    this._modifyApi_method = method;
    this._modifyApi_url = url;
    return originalXHROpen.apply(this, arguments);
  };

  XMLHttpRequest.prototype.send = function(body) {
    try {
      var url = this._modifyApi_url;
      var method = this._modifyApi_method || 'GET';
      if (url && body && typeof body === 'string') {
        var matchingRules = findMatchingRules(url, method);
        if (matchingRules.length > 0) {
          log('Intercepted XHR:', method, url);
          body = modifyBody(body, matchingRules, url);
        }
      }
    } catch (e) {
      console.error('[ModifyAPI] XHR error:', e);
    }
    return originalXHRSend.call(this, body);
  };

  console.log('[ModifyAPI] MAIN world ready - waiting for config...');
})();
