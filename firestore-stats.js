/* Shared Firestore stats loader for De Saloncoureurs. */
(() => {
  const PROJECT = 'wtc-saloncoureurs';
  const BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
  let cache = null;

  function numberValue(field) {
    if (!field) return 0;
    if (field.integerValue != null) return Number(field.integerValue) || 0;
    if (field.doubleValue != null) return Number(field.doubleValue) || 0;
    return 0;
  }

  function stringValue(field) {
    return typeof field?.stringValue === 'string' ? field.stringValue : null;
  }

  function athleteIdValue(field) {
    if (!field) return null;
    if (field.stringValue != null) return field.stringValue;
    if (field.integerValue != null) return String(field.integerValue);
    if (field.doubleValue != null) return String(field.doubleValue);
    return null;
  }

  function parseStatsDocument(document) {
    const f = document.fields || {};
    const firstName = stringValue(f.firstname) || '';
    const lastName = stringValue(f.lastname) || '';
    return {
      athleteId: athleteIdValue(f.athleteId),
      naam: firstName,
      firstname: firstName,
      lastname: lastName,
      initialen: ((firstName[0] || '') + (lastName[0] || '')).toUpperCase(),
      km: Math.round(numberValue(f.totalKm)),
      laaste: stringValue(f.lastRideDate)
        ? new Date(stringValue(f.lastRideDate)).toLocaleDateString('nl-BE', { day: 'numeric', month: 'short' })
        : '—',
      lastRideDate: stringValue(f.lastRideDate),
      totalElevation: Math.round(numberValue(f.totalElevation)),
      maxAvgSpeed: numberValue(f.maxAvgSpeed),
      maxAvgSpeedDistance: numberValue(f.maxAvgSpeedDistance),
      maxAvgSpeedDate: stringValue(f.maxAvgSpeedDate),
      maxSpeed: numberValue(f.maxSpeed),
      maxSpeedDistance: numberValue(f.maxSpeedDistance),
      maxSpeedDate: stringValue(f.maxSpeedDate),
      longestRide: numberValue(f.longestRide),
      longestRideDate: stringValue(f.longestRideDate),
      aantalRitten: Math.round(numberValue(f.aantalRitten)),
      updatedAt: stringValue(f.updatedAt),
      year: Math.round(numberValue(f.year))
    };
  }

  async function fetchStats({ refresh = false } = {}) {
    const now = Date.now();
    if (!refresh && cache && now - cache.fetchedAt < 60000) {
      return cache.documents;
    }

    const documents = [];
    let pageToken = null;

    do {
      const params = new URLSearchParams({ pageSize: '50' });
      if (pageToken) params.set('pageToken', pageToken);

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);
      let response;
      try {
        response = await fetch(`${BASE}/stats?${params}`, {
          cache: 'no-store',
          signal: controller.signal
        });
      } finally {
        clearTimeout(timeout);
      }

      if (!response.ok) {
        throw new Error(`Firestore stats ophalen mislukt (${response.status})`);
      }

      const data = await response.json();
      documents.push(...(data.documents || []));
      pageToken = data.nextPageToken || null;
    } while (pageToken);

    const currentYear = new Date().getFullYear();
    const leden = documents
      .map(parseStatsDocument)
      .filter((lid) => lid.naam && (!lid.year || lid.year === currentYear));

    cache = { fetchedAt: now, documents: leden };
    return leden;
  }

  window.SaloncoureursStats = {
    fetch: fetchStats,
    parseDocument: parseStatsDocument,
    numberValue
  };
})();
