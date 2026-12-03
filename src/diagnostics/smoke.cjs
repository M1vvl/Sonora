'use strict';
const assert = require('node:assert/strict');
const {app, BrowserWindow} = require('electron');
const fs = require('node:fs'), path = require('node:path');

async function runSmoke({dashboard, quit}) {
  const rendererErrors = [];
  const captureError = entry => { if (entry.level === 'error') rendererErrors.push(entry.message); };
  dashboard.webContents.on('console-message',captureError);
  if (dashboard.webContents.isLoading()) {
    await new Promise(resolve => dashboard.webContents.once('did-finish-load', resolve));
  }
  const state = await dashboard.webContents.executeJavaScript(
    "({nav: [...document.querySelectorAll('.rail-navigation [data-view]')].map(button=>button.dataset.view)," +
    " shape: !!window.pulse.onDashboardShape, storage: !!document.getElementById('account-location-choose')})"
  );
  assert.deepEqual(state, {nav:['anime','movies','music','settings'], shape:true, storage:true});
  assert.deepEqual(BrowserWindow.getAllWindows(), [dashboard]);
  dashboard.webContents.off('console-message',captureError);
  assert.deepEqual(rendererErrors, []);
  const output = process.env.PULSE_SMOKE_OUTPUT;
  if (output) {
    fs.mkdirSync(output, {recursive:true});
    fs.writeFileSync(path.join(output,'smoke-report.json'),JSON.stringify({
      version:app.getVersion(), rendererErrors, interaction:{navigation:true, accountStorage:true, dashboardOnly:true}
    }));
  }
  quit(0);
}
module.exports = {runSmoke};
