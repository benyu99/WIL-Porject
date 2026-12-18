import { Router } from 'express';
import {
  createCampaignForAdmin,
  listCampaignsForAdmin,
  reviewCampaign,
} from '../controllers/campaign.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  adminListCampaignsQuerySchema,
  campaignIdParamsSchema,
  createAdminCampaignSchema,
  reviewCampaignSchema,
} from '../validators/campaign.validator.js';

export const adminRouter = Router();

adminRouter.use(requireAuth, requireRole('ADMIN'));

adminRouter.post(
  '/campaigns',
  validate({ body: createAdminCampaignSchema }),
  createCampaignForAdmin,
);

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
