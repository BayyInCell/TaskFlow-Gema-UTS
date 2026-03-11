/**
 * config.js — Shared frontend configuration
 * Single source of truth for API base URL and storage keys.
 */

'use strict';

window.APP_CONFIG = {
  API_BASE: 'http://localhost:3000/api',

  STORAGE_KEYS: {
    ACCESS_TOKEN:  'tf_access',
    REFRESH_TOKEN: 'tf_refresh',
    USER:          'tf_user',
    AUTH_MSG:      'tf_auth_msg',
  },
};
