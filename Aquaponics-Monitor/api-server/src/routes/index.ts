import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import sensorRouter from "./sensor";
import deviceRouter from "./device";
import settingsRouter from "./settings";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/auth", authRouter);
router.use(sensorRouter);
router.use(deviceRouter);
router.use(settingsRouter);

export default router;
