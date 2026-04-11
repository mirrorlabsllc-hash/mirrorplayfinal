import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import mirrorPlayRouter from "./mirrorPlay";
import analyticsRouter from "./analytics";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(mirrorPlayRouter);
router.use(analyticsRouter);

export default router;
