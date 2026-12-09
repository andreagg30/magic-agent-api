// middlewares/requireAuth.ts
import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

export type AuthRequest = Request & {
  user?: {
    userId: string;
    email: string;
  };
};

export function verifyAccessToken(token: string) {
  const secret = process.env.JWT_ACCESS_SECRET;
  if (!secret) throw new Error("JWT_ACCESS_SECRET is not configured");

  const claims = jwt.verify(token, secret, { algorithms: ["HS256"] });
  if (typeof claims === "string" || typeof claims.exp !== "number"
    || typeof claims.userId !== "string" || typeof claims.email !== "string") {
    throw new Error("Invalid access token claims");
  }
  return { userId: claims.userId as string, email: claims.email as string };
}

export function requireAuth(
  req: AuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const accessToken = req.cookies.accessToken;

    if (!accessToken) {
      // La ausencia del access token es un estado de autenticación, no un
      // request inválido. El cliente usa el 401 para iniciar el refresh.
      return res.status(401).json({
        message: "tokenMissing",
      });
    }

    req.user = verifyAccessToken(accessToken);
    next();
  } catch {
    return res.status(401).json({
      message: "InvalidExiredToken",
    });
  }
}
