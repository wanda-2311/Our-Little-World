(function() {
  if (window.google && window.google.script && window.google.script.run) {
    return;
  }

  window.OLW_IS_VERCEL_BRIDGE = true;
  var STORAGE_API_KEY = 'olw_gas_api_url';
  var API_METHODS = [
    'registerUser',
    'loginUser',
    'validateSession',
    'logoutUser',
    'getDashboardData',
    'createPost',
    'toggleFavorite',
    'deletePost',
    'getPhotoFallbackDataUrl',
    'getVideoStreamChunk',
    'createAlbum',
    'assignPostToAlbum',
    'getMyMomentsForAlbumPicker',
    'assignPostsToAlbumBatch',
    'deleteAlbum'
  ];

  function getConfiguredApiUrl() {
    var fromConfig = String(window.OLW_API_URL || '').trim();
    if (fromConfig) {
      return fromConfig;
    }
    try {
      return String(window.localStorage.getItem(STORAGE_API_KEY) || '').trim();
    } catch (e) {
      return '';
    }
  }

  function saveCustomApiUrl(urlStr) {
    try {
      window.localStorage.setItem(STORAGE_API_KEY, urlStr);
    } catch (e) {}
  }

  window.openApiConfigModal = function() {
    var modal = document.getElementById('apiConfigModal');
    var input = document.getElementById('apiUrlInput');
    var alertBox = document.getElementById('apiConfigAlert');
    if (!modal || !input) {
      return;
    }
    if (alertBox) {
      alertBox.classList.add('hidden');
      alertBox.textContent = '';
    }
    input.value = getConfiguredApiUrl();
    modal.classList.remove('hidden');
  };

  window.closeApiConfigModal = function() {
    var modal = document.getElementById('apiConfigModal');
    if (modal) {
      modal.classList.add('hidden');
    }
  };

  window.handleSaveApiConfig = function(ev) {
    if (ev && ev.preventDefault) {
      ev.preventDefault();
    }
    var input = document.getElementById('apiUrlInput');
    var alertBox = document.getElementById('apiConfigAlert');
    var urlVal = String((input && input.value) || '').trim();

    if (urlVal.indexOf('https://script.google.com/') !== 0 || urlVal.indexOf('/exec') === -1) {
      if (alertBox) {
        alertBox.textContent = 'URL harus dimulai dengan https://script.google.com/... dan diakhiri /exec';
        alertBox.classList.remove('hidden');
      }
      return;
    }

    saveCustomApiUrl(urlVal);
    window.closeApiConfigModal();
    window.location.reload();
  };

  function invokeGasPost(actionName, args, successFn, failureFn) {
    var apiUrl = getConfiguredApiUrl();
    if (!apiUrl) {
      window.openApiConfigModal();
      if (typeof failureFn === 'function') {
        failureFn(new Error('URL Backend Google Apps Script (/exec) belum dihubungkan.'));
      }
      return;
    }

    fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8'
      },
      body: JSON.stringify({
        action: actionName,
        args: args
      }),
      redirect: 'follow'
    })
      .then(function(response) {
        return response.text().then(function(rawText) {
          var parsed = null;
          try {
            parsed = JSON.parse(rawText);
          } catch (parseErr) {
            throw new Error('Respons server bukan JSON. Pastikan code.gs sudah memuat doPost dan di-deploy New Version (Who has access: Anyone).');
          }
          if (!response.ok) {
            throw new Error((parsed && parsed.message) || ('HTTP Error ' + response.status));
          }
          return parsed;
        });
      })
      .then(function(data) {
        if (typeof successFn === 'function') {
          successFn(data);
        }
      })
      .catch(function(err) {
        if (typeof failureFn === 'function') {
          failureFn(err);
        }
      });
  }

  function createRunner(successFn, failureFn) {
    var runner = {
      withSuccessHandler: function(fn) {
        return createRunner(fn, failureFn);
      },
      withFailureHandler: function(fn) {
        return createRunner(successFn, fn);
      }
    };

    for (var i = 0; i < API_METHODS.length; i++) {
      (function(methodName) {
        runner[methodName] = function() {
          var args = Array.prototype.slice.call(arguments);
          invokeGasPost(methodName, args, successFn, failureFn);
        };
      })(API_METHODS[i]);
    }

    return runner;
  }

  window.google = {
    script: {
      run: createRunner(null, null)
    }
  };

  document.addEventListener('DOMContentLoaded', function() {
    var settingsBtn = document.getElementById('vercelApiSettingsBtn');
    if (settingsBtn) {
      settingsBtn.classList.remove('hidden');
    }
    if (!getConfiguredApiUrl()) {
      window.openApiConfigModal();
    }
  });
})();
