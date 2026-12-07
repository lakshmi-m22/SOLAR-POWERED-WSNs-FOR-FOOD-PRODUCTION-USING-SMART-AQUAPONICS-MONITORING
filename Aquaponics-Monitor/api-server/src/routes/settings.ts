import { Router, type IRouter } from "express";
import { db, settingsTable } from "@workspace/db";

const router: IRouter = Router();

router.get("/settings/thresholds", async (_req, res) => {
  try {
    let [settings] = await db.select().from(settingsTable).limit(1);
    if (!settings) {
      [settings] = await db
        .insert(settingsTable)
        .values({})
        .returning();
    }
    res.json(settings);
  } catch (err) {
    res.status(500).json({ error: "Internal Error", message: String(err) });
  }
});

router.put("/settings/thresholds", async (req, res) => {
  try {
    const body = req.body as {
      water_level_min: number;
      water_level_max: number;
      water_temp_min: number;
      water_temp_max: number;
      air_humidity_min: number;
      air_humidity_max: number;
      ph_min?: number | null;
      ph_max?: number | null;
    };

    let [settings] = await db.select().from(settingsTable).limit(1);
    if (!settings) {
      [settings] = await db.insert(settingsTable).values(body).returning();
    } else {
      [settings] = await db
        .update(settingsTable)
        .set({ ...body, updated_at: new Date() })
        .returning();
    }
    res.json(settings);
  } catch (err) {
    res.status(500).json({ error: "Internal Error", message: String(err) });
  }
});

export default router;
