import { Router, type IRouter } from "express";
import { db, sensorDataTable, devicesTable, settingsTable, alertsTable } from "@workspace/db";
import { eq, desc, gte, lte, and } from "drizzle-orm";
import { broadcastSensorData } from "../app";

const router: IRouter = Router();

router.post("/sensor-data", async (req, res) => {
  try {
    const { device_id, water_temp, air_humidity, water_level, ph } = req.body as {
      device_id: string;
      water_temp: number;
      air_humidity: number;
      water_level: number;
      ph?: number;
    };

    const [reading] = await db
      .insert(sensorDataTable)
      .values({ device_id, water_temp, air_humidity, water_level, ph: ph ?? null })
      .returning();

    await db
      .insert(devicesTable)
      .values({ device_id, online: true, last_seen: new Date() })
      .onConflictDoUpdate({
        target: devicesTable.device_id,
        set: { online: true, last_seen: new Date() },
      });

    const [settings] = await db.select().from(settingsTable).limit(1);
    if (settings) {
      await checkAndCreateAlerts(device_id, water_temp, air_humidity, water_level, ph, settings);
    }

    broadcastSensorData(reading);
    res.status(201).json(reading);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Error", message: String(err) });
  }
});

async function checkAndCreateAlerts(
  device_id: string,
  water_temp: number,
  air_humidity: number,
  water_level: number,
  ph: number | undefined,
  settings: { water_level_min: number; water_level_max: number; water_temp_min: number; water_temp_max: number; air_humidity_min: number; air_humidity_max: number; ph_min: number | null; ph_max: number | null }
) {
  const checks = [
    { metric: "water_temp", value: water_temp, min: settings.water_temp_min, max: settings.water_temp_max },
    { metric: "air_humidity", value: air_humidity, min: settings.air_humidity_min, max: settings.air_humidity_max },
    { metric: "water_level", value: water_level, min: settings.water_level_min, max: settings.water_level_max },
    ...(ph != null && settings.ph_min != null && settings.ph_max != null
      ? [{ metric: "ph", value: ph, min: settings.ph_min, max: settings.ph_max }]
      : []),
  ];

  for (const check of checks) {
    if (check.value < check.min) {
      await db.insert(alertsTable).values({
        metric: check.metric,
        value: check.value,
        threshold_type: "min",
        message: `${check.metric.replace("_", " ")} is below minimum threshold (${check.value} < ${check.min})`,
        severity: check.value < check.min * 0.8 ? "critical" : "warning",
        acknowledged: false,
      });
    } else if (check.value > check.max) {
      await db.insert(alertsTable).values({
        metric: check.metric,
        value: check.value,
        threshold_type: "max",
        message: `${check.metric.replace("_", " ")} is above maximum threshold (${check.value} > ${check.max})`,
        severity: check.value > check.max * 1.2 ? "critical" : "warning",
        acknowledged: false,
      });
    }
  }
}

router.get("/sensor-data", async (_req, res) => {
  try {
    const [reading] = await db
      .select()
      .from(sensorDataTable)
      .orderBy(desc(sensorDataTable.recorded_at))
      .limit(1);

    if (!reading) {
      res.json({
        id: 0,
        device_id: "esp32-default",
        water_temp: 0,
        air_humidity: 0,
        water_level: 0,
        ph: null,
        recorded_at: new Date().toISOString(),
      });
      return;
    }
    res.json(reading);
  } catch (err) {
    res.status(500).json({ error: "Internal Error", message: String(err) });
  }
});

router.get("/sensor-data/history", async (req, res) => {
  try {
    const { range = "day", from, to, metric = "water_temp" } = req.query as {
      range?: string;
      from?: string;
      to?: string;
      metric?: string;
    };

    let startDate: Date;
    let endDate = new Date();

    if (from && to) {
      startDate = new Date(from);
      endDate = new Date(to);
    } else {
      startDate = new Date();
      if (range === "day") startDate.setHours(startDate.getHours() - 24);
      else if (range === "week") startDate.setDate(startDate.getDate() - 7);
      else if (range === "month") startDate.setMonth(startDate.getMonth() - 1);
    }

    const rows = await db
      .select()
      .from(sensorDataTable)
      .where(
        and(
          gte(sensorDataTable.recorded_at, startDate),
          lte(sensorDataTable.recorded_at, endDate)
        )
      )
      .orderBy(sensorDataTable.recorded_at);

    const validMetrics: Record<string, keyof typeof rows[0]> = {
      water_temp: "water_temp",
      air_humidity: "air_humidity",
      water_level: "water_level",
      ph: "ph",
    };

    const col = validMetrics[metric] || "water_temp";

    const data = rows
      .filter((r) => r[col] != null)
      .map((r) => ({
        timestamp: r.recorded_at.toISOString(),
        value: (r[col] as number) ?? 0,
      }));

    res.json({ metric, range: from && to ? "custom" : range, data });
  } catch (err) {
    res.status(500).json({ error: "Internal Error", message: String(err) });
  }
});

router.get("/alerts", async (_req, res) => {
  try {
    const alerts = await db
      .select()
      .from(alertsTable)
      .orderBy(desc(alertsTable.created_at))
      .limit(50);
    res.json({ alerts });
  } catch (err) {
    res.status(500).json({ error: "Internal Error", message: String(err) });
  }
});

export default router;
