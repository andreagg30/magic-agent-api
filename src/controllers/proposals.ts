import type { Request, Response } from "express";
import { pool } from "../database/db-connection.js";
import proposalService from "../services/proposals.js";
import mailService from "../services/mails.js";
import { sendError, sendSuccess } from "../utils/api-response.js";

function proposalError(error: any, res: Response) {
  if (error?.code === "23503") {
    return sendError({ res, statusCode: 400, message: "InvalidProposalReference" });
  }
  if (["22001", "22003", "22007", "22P02", "23505"].includes(error?.code)) {
    return sendError({ res, statusCode: 400, message: "InvalidProposalPayload" });
  }
  console.error(error);
  return sendError({ res });
}

async function create(req: Request, res: Response) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const proposalId = await proposalService.create(req.body, client);
    await client.query("COMMIT");
    return sendSuccess({
      res,
      statusCode: 201,
      message: "ProposalCreated",
      data: { proposalId },
    });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => null);
    return proposalError(error, res);
  } finally {
    client.release();
  }
}

async function getAll(req: Request, res: Response) {
  try {
    const isPackage =
      req.query.isPackage === undefined
        ? undefined
        : req.query.isPackage === "true";
    const parentId = req.query.parentId as string | undefined;
    const isReservation =
      req.query.isReservation === undefined
        ? undefined
        : req.query.isReservation === "true";
    const proposals = await proposalService.getAll(
      isPackage,
      parentId,
      isReservation,
    );
    return sendSuccess({ res, data: { proposals } });
  } catch (error) {
    console.error(error);
    return sendError({ res });
  }
}

async function getPublicPackages(_req: Request, res: Response) {
  try {
    const packages = await proposalService.getAll(true, undefined, false);
    const proposals = packages
      .filter((proposal) => proposal.isActive === true)
      .map(({
        id, name, description, total, expirationDate, oldPrice, totalType, style, images,
        isPackage, isActive, showMainPage, addExtras, addVariations, specialBadge,
      }) => ({
        id, name, description, total, expirationDate, oldPrice, totalType, style, images,
        isPackage, isActive, showMainPage, addExtras, addVariations, specialBadge,
      }));
    return sendSuccess({ res, data: { proposals } });
  } catch (error) {
    console.error(error);
    return sendError({ res });
  }
}

async function getById(req: Request, res: Response) {
  try {
    const proposal = await proposalService.getById(req.params.id as string);
    if (!proposal) {
      return sendError({ res, statusCode: 404, message: "ProposalNotFound" });
    }
    return sendSuccess({ res, data: { proposal } });
  } catch (error) {
    console.error(error);
    return sendError({ res });
  }
}

async function getByResponseId(req: Request, res: Response) {
  try {
    const proposals = await proposalService.getByResponseId(
      req.params.responseId as string,
    );
    return sendSuccess({ res, data: { proposals } });
  } catch (error) {
    console.error(error);
    return sendError({ res });
  }
}

async function update(req: Request, res: Response) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const updated = await proposalService.update(
      req.params.id as string,
      req.body,
      client,
    );
    if (!updated) {
      await client.query("ROLLBACK");
      return sendError({ res, statusCode: 404, message: "ProposalNotFound" });
    }
    await client.query("COMMIT");
    return sendSuccess({ res, message: "ProposalUpdated" });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => null);
    return proposalError(error, res);
  } finally {
    client.release();
  }
}

async function remove(req: Request, res: Response) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const deleted = await proposalService.remove(req.params.id as string, client);
    if (!deleted) {
      await client.query("ROLLBACK");
      return sendError({ res, statusCode: 404, message: "ProposalNotFound" });
    }
    await client.query("COMMIT");
    return sendSuccess({ res, message: "ProposalDeleted" });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => null);
    return proposalError(error, res);
  } finally {
    client.release();
  }
}

async function select(req: Request, res: Response) {
  const client = await pool.connect();
  let proposalId: string | null;
  try {
    await client.query("BEGIN");
    proposalId = await proposalService.select(req.params.id as string, req.body, client);
    if (!proposalId) {
      await client.query("ROLLBACK");
      return sendError({ res, statusCode: 404, message: "ProposalNotFound" });
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => null);
    return proposalError(error, res);
  } finally {
    client.release();
  }

  const [confirmation, notification] = await Promise.allSettled([
    mailService.sendProposalSelected({ email: req.body.email, proposalId }),
    mailService.sendReservationNotification(proposalId),
  ]);
  if (confirmation.status === "rejected") {
    console.error("Proposal confirmation email failed", { proposalId, error: confirmation.reason });
  }
  if (notification.status === "rejected") {
    console.error("Reservation notification email failed", { proposalId, error: notification.reason });
  }
  return sendSuccess({
    res,
    message: "ProposalSelected",
    data: { proposalId, emailSent: confirmation.status === "fulfilled" },
  });
}

export default { create, getAll, getPublicPackages, getById, getByResponseId, update, remove, select };
