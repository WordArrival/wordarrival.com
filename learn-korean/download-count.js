// Count published Mac installers across releases of the Learn Korean edition.
(async () => {
  const counter = document.getElementById('download-count');
  if (!counter) return;

  const cacheKey = 'wordarrival.com.learn-korean.dmg-downloads.v3';
  const maxAge = 15 * 60 * 1000;
  const installer = /^WordArrival-Learn-Korean-\d+\.\d+\.\d+-arm64(?:-Notarized)?\.dmg$/;
  const endpoint = 'https://api.github.com/repos/WordArrival/wordarrival.com/releases';

  function render(total, checkedAt) {
    if (total === null) {
      counter.hidden = true;
      return;
    }
    const number = total.toLocaleString('en-US');
    counter.querySelector('[data-count-label]').textContent =
      number + (total === 1 ? ' Mac download' : ' Mac downloads');
    counter.title = 'Learn Korean for Mac · Downloads across all versions · Checked ' +
      new Date(checkedAt).toLocaleString();
    counter.hidden = false;
  }

  try {
    const saved = JSON.parse(localStorage.getItem(cacheKey));
    if (saved && Number.isSafeInteger(saved.checkedAt) && saved.checkedAt > 0 &&
        saved.checkedAt <= Date.now() &&
        (saved.total === null || (Number.isSafeInteger(saved.total) && saved.total >= 0))) {
      render(saved.total, saved.checkedAt);
      if (Date.now() - saved.checkedAt < maxAge) return;
    }
  } catch {
    // The statistic also works when a browser blocks local storage.
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const assets = new Map();
    for (let page = 1; ; page++) {
      const response = await fetch(endpoint + '?per_page=100&page=' + page, {
        credentials: 'omit',
        signal: controller.signal
      });
      if (!response.ok) return;
      const releases = await response.json();
      if (!Array.isArray(releases)) return;
      for (const release of releases) {
        if (release.draft || release.prerelease) continue;
        for (const asset of release.assets) {
          if (asset.state !== 'uploaded' || !installer.test(asset.name)) continue;
          if (!Number.isSafeInteger(asset.id) || !Number.isSafeInteger(asset.download_count) ||
              asset.download_count < 0) return;
          assets.set(asset.id, asset.download_count);
        }
      }
      if (releases.length < 100) break;
    }
    const total = assets.size ? Array.from(assets.values()).reduce((sum, count) => sum + count, 0) : null;
    const checkedAt = Date.now();
    render(total, checkedAt);
    try { localStorage.setItem(cacheKey, JSON.stringify({ total, checkedAt })); } catch {}
  } catch {
    // A failed or partial refresh leaves the last confirmed total on screen.
  } finally {
    clearTimeout(timeout);
  }
})();
