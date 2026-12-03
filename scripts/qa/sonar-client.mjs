// Minimal client for the self-hosted SonarQube web API. Shared by the issue export and the gate.

export function sonarConfig(env = process.env) {
  const host = env.SONAR_HOST_URL ?? "";
  const token = env.SONAR_TOKEN ?? "";
  const projectKey = env.SONAR_PROJECT_KEY ?? "penny";
  if (!host || !token) {
    throw new Error("SONAR_HOST_URL and SONAR_TOKEN are required (self-hosted SonarQube).");
  }
  return { host: host.replace(/\/+$/, ""), token, projectKey };
}

export async function sonarGet(config, path, params = {}) {
  const url = new URL(`${config.host}${path}`);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "")
      url.searchParams.set(key, String(value));
  }
  const auth = Buffer.from(`${config.token}:`).toString("base64");
  const response = await fetch(url, {
    headers: { Authorization: `Basic ${auth}`, Accept: "application/json" },
  });
  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`SonarQube ${path} returned ${response.status}: ${body.slice(0, 300)}`);
  }
  return response.json();
}

/** Pages an API that reports { paging: { total, pageIndex, pageSize }, ... } until every row is read. */
export async function sonarGetAll(config, path, containerKey, params = {}) {
  const pageSize = 500;
  const rows = [];
  for (let page = 1; page <= 200; page++) {
    const data = await sonarGet(config, path, { ...params, ps: pageSize, p: page });
    const items = data[containerKey] ?? [];
    rows.push(...items);
    const total = data.paging?.total ?? rows.length;
    if (rows.length >= total || items.length === 0) break;
  }
  return rows;
}
