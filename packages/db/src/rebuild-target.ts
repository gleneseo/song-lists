/**
 * The database host a connection string points at, with Neon's `-pooler`
 * marker taken off. Neon gives one endpoint two hostnames, pooled
 * (`ep-name-123-pooler.region.aws.neon.tech`) and direct
 * (`ep-name-123.region.aws.neon.tech`); both are the same database.
 * Returns `undefined` for anything unparseable
 */
function databaseHost(connectionString: string): string | undefined {
  try {
    const { hostname } = new URL(connectionString);

    return hostname === "" ? undefined : withoutPooler(hostname);
  } catch {
    return undefined;
  }
}

function withoutPooler(hostname: string): string {
  return hostname.toLowerCase().replace(/-pooler(?=\.)/, "");
}

/**
 * Whether `confirmHost` names the database `connectionString` points at, so
 * a rebuild goes ahead only against the database someone deliberately named.
 * The pooled and direct Neon hostnames count as the same; anything
 * unparseable or blank counts as not confirmed
 */
function isConfirmedRebuildTarget(
  connectionString: string,
  confirmHost: string,
): boolean {
  const host = databaseHost(connectionString);
  const confirmed = confirmHost.trim();

  return (
    host !== undefined && confirmed !== "" && host === withoutPooler(confirmed)
  );
}

export { databaseHost, isConfirmedRebuildTarget };
