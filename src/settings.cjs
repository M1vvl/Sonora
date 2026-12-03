const fs = require('node:fs');
const path = require('node:path');
const { normalize: normalizeTheme } = require('../ui/themes.js');
const DEFAULTS = Object.freeze({
  interfaceTheme: 'carbon-lime',
  pollIntervalMs: 1500,
  launchAtLogin: false
});
function sanitize(value, base = DEFAULTS) {
  const result = { ...base };
  if (!value || typeof value !== 'object') return result;
  if (typeof value.launchAtLogin === 'boolean') result.launchAtLogin = value.launchAtLogin;
  if (Object.hasOwn(value, 'interfaceTheme')) result.interfaceTheme = normalizeTheme(value.interfaceTheme);
  if (Number.isFinite(value.pollIntervalMs)) result.pollIntervalMs = Math.max(1000, Math.min(30000, Math.round(value.pollIntervalMs)));
  return result;
}
function createSettings(file) {
  let current = { ...DEFAULTS };
  try { current = sanitize(JSON.parse(fs.readFileSync(file, 'utf8'))); } catch {}
  return {
    get: () => structuredClone(current),
    save: (value) => {
      current = sanitize(value, current);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      const temporary = `${file}.tmp`;
      fs.writeFileSync(temporary, JSON.stringify(current, null, 2));
      fs.renameSync(temporary, file);
      return structuredClone(current);
    }
  };
}
module.exports = { DEFAULTS, sanitize, createSettings };
