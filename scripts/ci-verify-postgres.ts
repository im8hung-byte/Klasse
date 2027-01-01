import type { AddressInfo } from 'node:net';
import { createApp } from '../server.ts';

async function main(): Promise<void> {
  const expectPostgres = Boolean(process.env.DATABASE_URL?.trim());
  const { app, db, closeFrontend } = await createApp(
    expectPostgres ? undefined : ':memory:',
  );

  let server: ReturnType<typeof app.listen> | null = null;
  try {
    if (expectPostgres && db.dialect !== 'postgres') {
      throw new Error(`Expected postgres dialect when DATABASE_URL is set, got "${db.dialect}"`);
    }

    const pingRow = await db.get<{ ok: number | string }>('SELECT 1 as ok');
    if (!pingRow || Number(pingRow.ok) !== 1) {
      throw new Error(`Database ping failed: ${JSON.stringify(pingRow)}`);
    }

    for (const tableName of ['quotations', 'reservations', 'mill_qc_records']) {
      const countRow = await db.get<{ cnt: number | string }>(
        `SELECT COUNT(*) as cnt FROM ${tableName}`,
      );
      if (!countRow || Number.isNaN(Number(countRow.cnt))) {
        throw new Error(`Commercial table "${tableName}" verification failed.`);
      }
    }

    server = await new Promise<ReturnType<typeof app.listen>>((resolve, reject) => {
      const srv = app.listen(0, '127.0.0.1', () => resolve(srv));
      srv.on('error', reject);
    });

    const address = server.address() as AddressInfo;
    const healthRes = await fetch(`http://127.0.0.1:${address.port}/api/health`);
    const healthJson = (await healthRes.json()) as {
      ok?: boolean;
      dbConnected?: boolean;
      dialect?: string;
    };

    if (healthRes.status !== 200 || !healthJson.ok || !healthJson.dbConnected) {
      throw new Error(
        `/api/health verification failed (HTTP ${healthRes.status}): ${JSON.stringify(healthJson)}`,
      );
    }

    if (healthJson.dialect !== db.dialect) {
      throw new Error(
        `/api/health dialect mismatch: expected "${db.dialect}", got "${healthJson.dialect}"`,
      );
    }

    console.log(
      `Schema bootstrap & /api/health verified (dialect=${db.dialect}, status=${healthRes.status}).`,
    );
  } finally {
    if (server) {
      await new Promise<void>((resolve) => server!.close(() => resolve()));
    }
    if (closeFrontend) {
      await closeFrontend();
    }
    await db.close();
  }
}

main().catch((err) => {
  console.error('CI database verification failed:', err);
  process.exit(1);
});
