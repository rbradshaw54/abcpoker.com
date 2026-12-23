import { Router, type IRouter } from "express";
import healthRouter from "./health";
import { router as abcPokerRouter } from "./abcpoker.js";

const router: IRouter = Router();

router.use(healthRouter);
router.use(abcPokerRouter); // last: it answers 404 for anything unknown

export default router;
