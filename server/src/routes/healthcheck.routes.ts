import { Hono } from "hono";
import { healthCheck } from "../controllers/healthcheck.controller";

const router = new Hono();

router.get("/", healthCheck);

export default router;
