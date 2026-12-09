import { Router } from "express";
import proposalController from "../controllers/proposals.js";
import { requireAuth } from "../middlewares/require-auth.js";
import { validateRequest } from "../validators/validateRequest.js";
import {
  getProposalsValidator,
  proposalIdParamValidator,
  proposalResponseIdParamValidator,
  saveProposalValidator,
  selectProposalValidator,
} from "../validators/proposals.js";
const router = Router();

router.get(
  "/",
  (req, _res, next) => {
    const { isPackage, isReservation, parentId, showAll } = req.query;
    if (
      isPackage === "true" &&
      parentId === undefined &&
      (showAll === undefined || showAll === "false") &&
      (isReservation === undefined || isReservation === "false")
    ) {
      return next();
    }
    next("route");
  },
  proposalController.getPublicPackages,
);
router.get(
  "/:id",
  proposalIdParamValidator,
  validateRequest,
  proposalController.getById,
);
router.post(
  "/:id/selection",
  proposalIdParamValidator,
  selectProposalValidator,
  validateRequest,
  proposalController.select,
);
router.use(requireAuth);
router.get(
  "/",
  getProposalsValidator,
  validateRequest,
  proposalController.getAll,
);
router.get(
  "/response/:responseId",
  proposalResponseIdParamValidator,
  validateRequest,
  proposalController.getByResponseId,
);
router.post(
  "/",
  saveProposalValidator,
  validateRequest,
  proposalController.create,
);
router.put(
  "/:id",
  proposalIdParamValidator,
  saveProposalValidator,
  validateRequest,
  proposalController.update,
);
router.delete(
  "/:id",
  proposalIdParamValidator,
  validateRequest,
  proposalController.remove,
);

export default router;
