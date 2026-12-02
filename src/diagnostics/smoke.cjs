'use strict';
const assert = require('node:assert/strict');

async function runSmoke({dashboard, island, quit}) {
  for (const window of [dashboard, island]) {
    if (window.webContents.isLoading()) {
      await new Promise(resolve => window.webContents.once('did-finish-load', resolve));
    }
  }
  const navigation = await dashboard.webContents.executeJavaScript(
    "Array.from(document.querySelectorAll('.rail-navigation [data-view]'), button => button.dataset.view)"
  );
  assert.deepEqual(navigation, ['anime', 'movies', 'music', 'settings']);
  assert.equal(await island.webContents.executeJavaScript(
    "Boolean(document.getElementById('island-toggle'))"
  ), true);
  quit(0);
}
module.exports = {runSmoke};
