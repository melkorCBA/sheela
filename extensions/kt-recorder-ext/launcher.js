// Launcher page — opened by the kt2qa skill when Chrome starts.
// Chrome requires a real user gesture to open the side panel, so we show
// a single button. One click → side panel opens → tab navigates away.

document.getElementById('btn').addEventListener('click', () => {
  chrome.storage.session.set({ kt2qa_autoclose: true }, () => {
    chrome.windows.getCurrent({}, (win) => {
      chrome.sidePanel.open({ windowId: win.id }, () => {
        chrome.tabs.getCurrent((tab) => {
          if (tab) chrome.tabs.update(tab.id, { url: 'chrome://newtab/' });
        });
      });
    });
  });
});
