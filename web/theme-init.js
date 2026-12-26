// Set the paper colour before the first paint, including on the model viewer.
try {
  if (localStorage.getItem('zj-theme') === 'night') {
    document.documentElement.dataset.theme = 'night';
    document.querySelector('meta[name="theme-color"]').content = '#102637';
  }
} catch { /* Private windows can disable storage. */ }
