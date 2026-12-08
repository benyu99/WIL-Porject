import { Router } from 'express';
import {
  listCampaignsForAdmin,
  reviewCampaign,
} from '../controllers/campaign.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  adminListCampaignsQuerySchema,
  campaignIdParamsSchema,
  reviewCampaignSchema,
} from '../validators/campaign.validator.js';

export const adminRouter = Router();

adminRouter.use(requireAuth, requireRole('ADMIN'));

adminRouter.get(
  '/campaigns',
  validate({ query: adminListCampaignsQuerySchema }),
  listCampaignsForAdmin,
);

adminRouter.patch(
  '/campaigns/:id/approval',
  validate({ params: campaignIdParamsSchema, body: reviewCampaignSchema }),
  reviewCampaign,
);
