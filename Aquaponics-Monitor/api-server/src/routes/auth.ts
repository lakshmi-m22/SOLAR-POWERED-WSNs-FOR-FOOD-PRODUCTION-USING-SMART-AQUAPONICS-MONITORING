import { Router, type IRouter } from "express";

const router: IRouter = Router();

const SHARED_PASSWORD = process.env.AQUAPONICS_PASSWORD || "aqua1234";

router.post("/login", (req, res) => {
  const { password } = req.body as { password?: string };
  if (!password || password !== SHARED_PASSWORD) {
    res.status(401).json({ error: "Unauthorized", message: "Invalid password" });
    return;
  }
  res.json({ success: true, token: "aquaponics-session-token", message: "Login successful" });
});

export default router;
