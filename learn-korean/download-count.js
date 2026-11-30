// Count published Mac installers across releases of the Learn Korean edition.
(async () => {
  const counter = document.getElementById('download-count');
  if (!counter) return;

  const cacheKey = 'wordarrival.com.learn-korean.dmg-downloads.v4';
  const maxAge = 15 * 60 * 1000;
  const installer = /^WordArrival-Learn-Korean-\d+\.\d+\.\d+-arm64(?:-Notarized)?\.dmg$/;
  const endpoint = 'https://api.github.com/repos/WordArrival/wordarrival.com/releases';

  function render(total, checkedAt) {
    const number = total.toLocaleString('en-US');
    counter.textContent = number + (total === 1 ? ' Mac download' : ' Mac downloads');
    counter.title = 'Direct Mac installer downloads across all versions. Last checked ' +
      new Date(checkedAt).toLocaleString() + '.';
  }

  const snapshotTime = Date.parse(counter.dataset.checkedAt);
  try {
    const saved = JSON.parse(localStorage.getItem(cacheKey));
    if (saved && Number.isSafeInteger(saved.checkedAt) && saved.checkedAt >= snapshotTime &&
        saved.checkedAt <= Date.now() &&
        Number.isSafeInteger(saved.total) && saved.total >= 0) {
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
    if (!assets.size) return;
    const total = Array.from(assets.values()).reduce((sum, count) => sum + count, 0);
    const checkedAt = Date.now();
    render(total, checkedAt);
    try { localStorage.setItem(cacheKey, JSON.stringify({ total, checkedAt })); } catch {}
  } catch {
    // A failed or partial refresh leaves the last confirmed total on screen.
  } finally {
    clearTimeout(timeout);
  }
})();
