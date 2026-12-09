import type { Response, NextFunction } from "express";
import type { AuthRequest } from "./require-auth.js";
import userService from "../services/users.js";

export async function isAdmin(req: AuthRequest): Promise<boolean> {
  if (!req.user) return false;
  const user = await userService.getUserById({ userId: req.user.userId });
  return user?.is_active === true && user.email_verified === true && user.user_type_id === 1;
}

export async function requireAdmin(req: AuthRequest, res: Response, next: NextFunction) {
  if (!(await isAdmin(req))) return res.sendStatus(403);
  next();
}

export function protectUserUpdate(req: AuthRequest, res: Response, next: NextFunction) {
  if (req.user?.userId === req.params.id
    && !["user_type_id", "email_verified", "is_active"].some((field) => Object.hasOwn(req.body, field))) {
    return next();
  }
  return requireAdmin(req, res, next);
}
