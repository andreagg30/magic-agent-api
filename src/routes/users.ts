import { Router, type RequestHandler } from "express";
import userController from "../controllers/users.js";
import { addUserValidator, getUserValidator, userIdValidator, updateUserValidator } from "../validators/users.js";
import { validateRequest } from "../validators/validateRequest.js";
import { requireAuth } from "../middlewares/require-auth.js";

import { protectUserUpdate, requireAdmin } from "../middlewares/require-admin.js";

const router = Router();

router.get("/", requireAuth, userController.getAll);

router.post("/logout", userController.logout);

router.post("/login", getUserValidator, validateRequest, userController.login);

router.post(
  "/signup",
  addUserValidator,
  validateRequest,
  ((req, res, next) => {
    if (req.body.email_verified !== true
      && (req.body.user_type_id === undefined || req.body.user_type_id === 2)) {
      return next();
    }
    return requireAuth(req, res, () => requireAdmin(req, res, next).catch(next));
  }) as RequestHandler,
  userController.signUp,
);

router.get("/getProfile", requireAuth, userController.getUserById);
router.get("/me/dashboard", requireAuth, userController.getDashboard);

router.get("/:id", requireAuth, userIdValidator, validateRequest, userController.getByIdWithProposals);
router.put("/:id", requireAuth, userIdValidator, updateUserValidator, validateRequest, protectUserUpdate, userController.update);
router.delete("/:id", requireAuth, userIdValidator, validateRequest, requireAdmin, userController.remove);

export default router;
