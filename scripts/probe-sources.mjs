const ASSETS = [
  { symbol: 'BHP.AX', name: 'BHP Group', type: 'asx_equity' },
  { symbol: 'RIO.AX', name: 'Rio Tinto', type: 'asx_equity' },
  { symbol: 'FMG.AX', name: 'Fortescue', type: 'asx_equity' },
  { symbol: 'PLS.AX', name: 'Pilbara Minerals', type: 'asx_equity' },
  { symbol: 'IGO.AX', name: 'IGO Limited', type: 'asx_equity' },
  { symbol: 'GC=F', name: 'Gold Futures', type: 'commodity_proxy' },
  { symbol: 'HG=F', name: 'Copper Futures', type: 'commodity_proxy' },
  { symbol: 'LIT', name: 'Global Lithium/Battery ETF proxy', type: 'commodity_proxy' }
];

function average(values) {
  const clean = values.filter((value) => Number.isFinite(value));
  return clean.length ? clean.reduce((sum, value) => sum + value, 0) / clean.length : null;
}

function percentChange(first, last) {
  if (!Number.isFinite(first) || !Number.isFinite(last) || first === 0) return null;
  return ((last - first) / first) * 100;
}

async function fetchChart(asset) {
  const url = new URL(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(asset.symbol)}`);
  url.searchParams.set('range', '1mo');
  url.searchParams.set('interval', '1d');

  const response = await fetch(url, {
    headers: {
      Accept: 'application/json',
      'User-Agent': 'Mozilla/5.0 mining-research-agent-source-probe'
    }
  });

  if (!response.ok) {
    throw new Error(`${asset.symbol} returned HTTP ${response.status}`);
  }

  const body = await response.json();
  const result = body.chart?.result?.[0];
  const quote = result?.indicators?.quote?.[0];
  const closes = quote?.close?.filter((value) => Number.isFinite(value)) ?? [];
  const volumes = quote?.volume?.filter((value) => Number.isFinite(value)) ?? [];

  if (!closes.length) {
    throw new Error(`${asset.symbol} returned no close prices`);
  }

  return {
    ...asset,
    currency: result.meta?.currency ?? null,
    exchange: result.meta?.exchangeName ?? null,
    points: closes.length,
    latestClose: Number(closes.at(-1).toFixed(4)),
    oneMonthChangePct: Number(percentChange(closes[0], closes.at(-1)).toFixed(2)),
    averageVolume: volumes.length ? Math.round(average(volumes)) : null,
    source: 'Yahoo Finance chart API prototype endpoint'
  };
}

async function main() {
  const settled = await Promise.allSettled(ASSETS.map(fetchChart));
  const rows = settled.map((result, index) => {
    if (result.status === 'fulfilled') return result.value;
    return {
      ...ASSETS[index],
      error: result.reason.message
    };
  });

  console.log(JSON.stringify({
    generatedAt: new Date().toISOString(),
    purpose: 'Prototype data-source validation for ASX mining and commodity research workflows.',
    rows
  }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

