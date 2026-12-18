import { prisma } from '../lib/prisma.js';
import { ApiError } from '../utils/apiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { serializeCampaign } from '../utils/serialize.js';

const campaignInclude = {
  category: true,
  owner: { select: { id: true, name: true } },
  reviewedBy: { select: { id: true, name: true } },
};

const CONTENT_FIELDS = [
  'title',
  'description',
  'goalAmount',
  'categoryId',
  'startDate',
  'endDate',
];

const ensureCategoryExists = async (categoryId) => {
  if (categoryId == null) return;
  const category = await prisma.category.findUnique({
    where: { id: categoryId },
    select: { id: true },
  });
  if (!category) {
    throw ApiError.badRequest('INVALID_CATEGORY', 'The selected category does not exist.');
  }
};

const assertValidDateRange = (startDate, endDate) => {
  if (startDate && endDate && startDate > endDate) {
    throw ApiError.badRequest('INVALID_DATE_RANGE', 'endDate must be on or after startDate.');
  }
};

export const listCampaigns = asyncHandler(async (req, res) => {
  const { page, limit, categoryId, status } = req.validatedQuery;

  const where = {
    approvalStatus: 'APPROVED',
    ...(categoryId !== undefined ? { categoryId } : {}),
    ...(status ? { status } : {}),
  };

  const [total, campaigns] = await prisma.$transaction([
    prisma.campaign.count({ where }),
    prisma.campaign.findMany({
      where,
      include: campaignInclude,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  res.json({ items: campaigns.map(serializeCampaign), total, page, limit });
});

export const getCampaign = asyncHandler(async (req, res) => {
  const campaign = await prisma.campaign.findUnique({
    where: { id: req.validatedParams.id },
    include: campaignInclude,
  });

  if (!campaign) {
    throw ApiError.notFound('Campaign not found.');
  }

  // Approved campaigns are public. Pending/rejected ones are only visible to
  // their owner and to administrators; everyone else gets 404 (not 403) so the
  // campaign's existence is not disclosed.
  const isApproved = campaign.approvalStatus === 'APPROVED';
  const isOwner = req.user && req.user.id === campaign.ownerId;
  const isAdmin = req.user && req.user.role === 'ADMIN';

  if (!isApproved && !isOwner && !isAdmin) {
    throw ApiError.notFound('Campaign not found.');
  }

  res.json({ campaign: serializeCampaign(campaign) });
});

export const createCampaign = asyncHandler(async (req, res) => {
  const {
    title,
    description,
    goalAmount,
    categoryId,
    startDate,
    endDate,
  } = req.body;

  await ensureCategoryExists(categoryId);
  assertValidDateRange(startDate, endDate);

  const campaign = await prisma.campaign.create({
    data: {
      title,
      description,
      goalAmount,
      categoryId,
      // New campaigns always wait for moderation.
      status: 'draft',
      approvalStatus: 'PENDING',
      startDate,
      endDate,
      // The owner is always the authenticated user, never a client-provided id.
      ownerId: req.user.id,
    },
    include: campaignInclude,
  });

  res.status(201).json({ campaign: serializeCampaign(campaign) });
});

export const createCampaignForAdmin = asyncHandler(async (req, res) => {
  const {
    title,
    description,
    goalAmount,
    categoryId,
    startDate,
    endDate,
  } = req.body;

  await ensureCategoryExists(categoryId);
  assertValidDateRange(startDate, endDate);

  const campaign = await prisma.campaign.create({
    data: {
      title,
      description,
      goalAmount,
      categoryId,
      status: 'active',
      approvalStatus: 'APPROVED',
      rejectionReason: null,
      reviewedAt: new Date(),
      reviewedById: req.user.id,
      startDate,
      endDate,
      ownerId: req.user.id,
    },
    include: campaignInclude,
  });

  res.status(201).json({ campaign: serializeCampaign(campaign) });
});

export const updateCampaign = asyncHandler(async (req, res) => {
  const { id } = req.validatedParams;
  const updates = req.body;

  const existing = await prisma.campaign.findUnique({ where: { id } });
  if (!existing) {
    throw ApiError.notFound('Campaign not found.');
  }
  if (existing.ownerId !== req.user.id) {
    throw ApiError.forbidden('Only the campaign owner can update this campaign.');
  }

  if (updates.categoryId !== undefined) {
    await ensureCategoryExists(updates.categoryId);
  }

  // Validate the effective date range after merging the patch into the row.
  const startDate = updates.startDate !== undefined ? updates.startDate : existing.startDate;
  const endDate = updates.endDate !== undefined ? updates.endDate : existing.endDate;
  assertValidDateRange(startDate, endDate);

  const contentChanged = CONTENT_FIELDS.some((field) => updates[field] !== undefined);
  const needsReview =
    contentChanged &&
    (existing.approvalStatus === 'APPROVED' || existing.approvalStatus === 'REJECTED');

  const campaign = await prisma.campaign.update({
    where: { id },
    data: {
      ...updates,
      // Editing an approved (or rejected) campaign sends it back to the queue.
      ...(needsReview
        ? {
            approvalStatus: 'PENDING',
            rejectionReason: null,
            reviewedAt: null,
            reviewedById: null,
          }
        : {}),
    },
    include: campaignInclude,
  });

  res.json({ campaign: serializeCampaign(campaign) });
});

export const deleteCampaign = asyncHandler(async (req, res) => {
  const { id } = req.validatedParams;

  const existing = await prisma.campaign.findUnique({
    where: { id },
    select: { ownerId: true },
  });
  if (!existing) {
    throw ApiError.notFound('Campaign not found.');
  }
  if (existing.ownerId !== req.user.id) {
    throw ApiError.forbidden('Only the campaign owner can delete this campaign.');
  }

  await prisma.campaign.delete({ where: { id } });
  res.status(204).end();
});

export const listCampaignsForAdmin = asyncHandler(async (req, res) => {
  const { page, limit, approvalStatus, status } = req.validatedQuery;

  const where = {
    ...(approvalStatus ? { approvalStatus } : {}),
    ...(status ? { status } : {}),
  };

  const [total, campaigns] = await prisma.$transaction([
    prisma.campaign.count({ where }),
    prisma.campaign.findMany({
      where,
      include: campaignInclude,
      orderBy: [{ approvalStatus: 'asc' }, { createdAt: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  res.json({ items: campaigns.map(serializeCampaign), total, page, limit });
});

export const reviewCampaign = asyncHandler(async (req, res) => {
  const { id } = req.validatedParams;
  const { decision, reason } = req.body;

  const existing = await prisma.campaign.findUnique({ where: { id } });
  if (!existing) {
    throw ApiError.notFound('Campaign not found.');
  }
  if (existing.approvalStatus !== 'PENDING') {
    throw ApiError.conflict('Only campaigns waiting for review can be approved or rejected.');
  }

  const approved = decision === 'APPROVED';

  const campaign = await prisma.campaign.update({
    where: { id },
    data: {
      approvalStatus: decision,
      rejectionReason: approved ? null : reason,
      reviewedAt: new Date(),
      reviewedById: req.user.id,
      ...(approved
        ? { ...(existing.status === 'draft' ? { status: 'active' } : {}) }
        : { status: 'draft' }),
    },
    include: campaignInclude,
  });

  res.json({ campaign: serializeCampaign(campaign) });
});
