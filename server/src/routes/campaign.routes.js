import { Router } from 'express';
import {
  createCampaign,
  deleteCampaign,
  getCampaign,
  listCampaigns,
  updateCampaign,
} from '../controllers/campaign.controller.js';
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  campaignIdParamsSchema,
  createCampaignSchema,
  listCampaignsQuerySchema,
  updateCampaignSchema,
} from '../validators/campaign.validator.js';

export const campaignRouter = Router();

// Public reads. optionalAuth lets owners and admins see their own
// pending/rejected campaigns; anonymous visitors only see approved ones.
campaignRouter.get('/', validate({ query: listCampaignsQuerySchema }), listCampaigns);
campaignRouter.get(
  '/:id',
  optionalAuth,
  validate({ params: campaignIdParamsSchema }),
  getCampaign,
);

// Authenticated writes.
campaignRouter.post(
  '/',
  requireAuth,
  requireRole('USER', 'SMALL_BUSINESS_OWNER'),
  validate({ body: createCampaignSchema }),
  createCampaign,
);
campaignRouter.patch(
  '/:id',
  requireAuth,
  validate({ params: campaignIdParamsSchema, body: updateCampaignSchema }),
  updateCampaign,
);
campaignRouter.delete(
  '/:id',
  requireAuth,
  validate({ params: campaignIdParamsSchema }),
  deleteCampaign,
);
