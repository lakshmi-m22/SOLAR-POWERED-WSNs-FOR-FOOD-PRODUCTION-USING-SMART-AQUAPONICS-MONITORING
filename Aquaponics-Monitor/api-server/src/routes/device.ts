import { Router, type IRouter } from "express";
import { db, devicesTable, commandsTable, settingsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";

const router: IRouter = Router();

const DEFAULT_DEVICE_ID = "esp32-default";

router.get("/device/status", async (_req, res) => {
  try {
    let [device] = await db.select().from(devicesTable).where(eq(devicesTable.device_id, DEFAULT_DEVICE_ID));

    if (!device) {
      [device] = await db
        .insert(devicesTable)
        .values({ device_id: DEFAULT_DEVICE_ID })
        .returning();
    }

    const lastSeenMs = device.last_seen ? Date.now() - device.last_seen.getTime() : null;
    const isOnline = lastSeenMs !== null && lastSeenMs < 15000;

    res.json({
      device_id: device.device_id,
      online: isOnline,
      last_seen: device.last_seen?.toISOString() ?? null,
      pump_on: device.pump_on,
      aerator_on: device.aerator_on,
      automation_mode: device.automation_mode,
    });
  } catch (err) {
    res.status(500).json({ error: "Internal Error", message: String(err) });
  }
});

router.post("/device/pump", async (req, res) => {
  try {
    const { device_id = DEFAULT_DEVICE_ID, state } = req.body as { device_id?: string; state: boolean };

    await db
      .insert(devicesTable)
      .values({ device_id, pump_on: state })
      .onConflictDoUpdate({
        target: devicesTable.device_id,
        set: { pump_on: state },
      });

    const [cmd] = await db
      .insert(commandsTable)
      .values({
        device_id,
        command_type: "pump",
        payload: { state },
        executed: false,
      })
      .returning();

    res.json({ success: true, command_id: cmd.id, message: `Pump turned ${state ? "ON" : "OFF"}` });
  } catch (err) {
    res.status(500).json({ error: "Internal Error", message: String(err) });
  }
});

router.post("/device/aerator", async (req, res) => {
  try {
    const { device_id = DEFAULT_DEVICE_ID, state } = req.body as { device_id?: string; state: boolean };

    await db
      .insert(devicesTable)
      .values({ device_id, aerator_on: state })
      .onConflictDoUpdate({
        target: devicesTable.device_id,
        set: { aerator_on: state },
      });

    const [cmd] = await db
      .insert(commandsTable)
      .values({
        device_id,
        command_type: "aerator",
        payload: { state },
        executed: false,
      })
      .returning();

    res.json({ success: true, command_id: cmd.id, message: `Aerator turned ${state ? "ON" : "OFF"}` });
  } catch (err) {
    res.status(500).json({ error: "Internal Error", message: String(err) });
  }
});

router.post("/device/automation", async (req, res) => {
  try {
    const { device_id = DEFAULT_DEVICE_ID, enabled } = req.body as { device_id?: string; enabled: boolean };

    await db
      .insert(devicesTable)
      .values({ device_id, automation_mode: enabled })
      .onConflictDoUpdate({
        target: devicesTable.device_id,
        set: { automation_mode: enabled },
      });

    const [cmd] = await db
      .insert(commandsTable)
      .values({
        device_id,
        command_type: "automation",
        payload: { enabled },
        executed: false,
      })
      .returning();

    res.json({ success: true, command_id: cmd.id, message: `Automation ${enabled ? "enabled" : "disabled"}` });
  } catch (err) {
    res.status(500).json({ error: "Internal Error", message: String(err) });
  }
});

router.get("/device/commands/pending", async (req, res) => {
  try {
    const { device_id = DEFAULT_DEVICE_ID } = req.query as { device_id?: string };

    const commands = await db
      .select()
      .from(commandsTable)
      .where(and(eq(commandsTable.device_id, device_id), eq(commandsTable.executed, false)));

    await db
      .update(commandsTable)
      .set({ executed: true })
      .where(and(eq(commandsTable.device_id, device_id), eq(commandsTable.executed, false)));

    res.json({
      commands: commands.map((c) => ({
        id: c.id,
        command_type: c.command_type,
        payload: c.payload,
        created_at: c.created_at.toISOString(),
      })),
    });
  } catch (err) {
    res.status(500).json({ error: "Internal Error", message: String(err) });
  }
});

export default router;
