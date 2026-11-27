const fs = require('fs');
const path = require('path');

const filePath = path.resolve('A:/Community Project Clg/js/data-store.js');
let code = fs.readFileSync(filePath, 'utf8');

// Replace localStorage direct calls with safe methods
code = code.replace(
  '  initStorage() {\n    if (typeof localStorage === \'undefined\') return;\n\n    // Initialize clean storage if missing. Strictly zero fake records.\n    if (!localStorage.getItem(STORAGE_KEYS.CHARGERS)) {\n      localStorage.setItem(STORAGE_KEYS.CHARGERS, JSON.stringify([]));\n    }\n    if (!localStorage.getItem(STORAGE_KEYS.BOOKINGS)) {\n      localStorage.setItem(STORAGE_KEYS.BOOKINGS, JSON.stringify([]));\n    }\n  }',
  `  initStorage() {
    if (!this._getItem(STORAGE_KEYS.CHARGERS)) {
      this._setItem(STORAGE_KEYS.CHARGERS, []);
    }
    if (!this._getItem(STORAGE_KEYS.BOOKINGS)) {
      this._setItem(STORAGE_KEYS.BOOKINGS, []);
    }
  }

  _getItem(key) {
    if (typeof localStorage !== 'undefined') {
      try {
        const data = localStorage.getItem(key);
        return data ? JSON.parse(data) : null;
      } catch (e) {
        return null;
      }
    }
    if (!this._memoryStore) this._memoryStore = {};
    const data = this._memoryStore[key];
    return data ? JSON.parse(data) : null;
  }

  _setItem(key, value) {
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch (e) {
        console.error('[DataStore] Save failed:', e);
      }
    } else {
      if (!this._memoryStore) this._memoryStore = {};
      this._memoryStore[key] = JSON.stringify(value);
    }
  }`
);

code = code.replace(
  `  getChargers() {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.CHARGERS);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      return [];
    }
  }`,
  `  getChargers() {
    const data = this._getItem(STORAGE_KEYS.CHARGERS);
    return Array.isArray(data) ? data : [];
  }`
);

code = code.replace(
  `  getBookings() {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.BOOKINGS);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      return [];
    }
  }`,
  `  getBookings() {
    const data = this._getItem(STORAGE_KEYS.BOOKINGS);
    return Array.isArray(data) ? data : [];
  }`
);

code = code.replace(
  `  saveItem(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      console.error('[DataStore] Save failed:', e);
    }
  }`,
  `  saveItem(key, value) {
    this._setItem(key, value);
  }`
);

code = code.replace(
  `  getChargerSchedule(chargerId) {
    try {
      const data = localStorage.getItem(\`\${STORAGE_KEYS.SCHEDULES}_\${chargerId}\`);
      return data ? JSON.parse(data) : { ...DEFAULT_WEEKLY_SCHEDULE };
    } catch (e) {
      return { ...DEFAULT_WEEKLY_SCHEDULE };
    }
  }`,
  `  getChargerSchedule(chargerId) {
    const data = this._getItem(\`\${STORAGE_KEYS.SCHEDULES}_\${chargerId}\`);
    return data ? data : { ...DEFAULT_WEEKLY_SCHEDULE };
  }`
);

code = code.replace(
  `  getHostSettings(hostId) {
    try {
      const data = localStorage.getItem(\`\${STORAGE_KEYS.HOST_SETTINGS}_\${hostId}\`);
      return data ? JSON.parse(data) : {
        bankName: '',
        accountNumber: '',
        ifscCode: '',
        upiVpa: '',
        notifySms: true,
        notifyEmail: true
      };
    } catch (e) {
      return {
        bankName: '',
        accountNumber: '',
        ifscCode: '',
        upiVpa: '',
        notifySms: true,
        notifyEmail: true
      };
    }
  }`,
  `  getHostSettings(hostId) {
    const data = this._getItem(\`\${STORAGE_KEYS.HOST_SETTINGS}_\${hostId}\`);
    return data ? data : {
      bankName: '',
      accountNumber: '',
      ifsc: '',
      upiId: '',
      notifySms: true,
      notifyEmail: true
    };
  }`
);

fs.writeFileSync(filePath, code, 'utf8');
console.log('data-store.js updated successfully!');

