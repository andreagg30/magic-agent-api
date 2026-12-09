import { Router} from "express";
import sessionController from "../controllers/sessions.js";

import { requireAuth, verifyAccessToken } from "../middlewares/require-auth.js";
import { isAdmin } from "../middlewares/require-admin.js";

const router = Router();

router.get("/crm-token", requireAuth, async (req, res) => {
  res.set("Cache-Control", "no-store");
  if (!(await isAdmin(req))) {
    return res.status(403).json({ message: "Se requieren permisos de administrador" });
  }
  return res.json({ accessToken: req.cookies.accessToken });
});

router.get("/crm-authorize", async (req, res) => {
  res.set("Cache-Control", "no-store");
  const bearer = /^Bearer ([^\s]+)$/i.exec(req.get("Authorization") || "");
  if (!bearer) return res.sendStatus(401);

  let user;
  try {
    user = verifyAccessToken(bearer[1]);
  } catch {
    return res.sendStatus(401);
  }

  return res.sendStatus(await isAdmin(Object.assign(req, { user })) ? 204 : 403);
});

router.post("/refresh", sessionController.refreshSession);

export default router;