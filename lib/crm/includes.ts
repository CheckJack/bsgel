export const crmOwnerSelect = {
  id: true,
  name: true,
  email: true,
} as const;

export const crmCompanyInclude = {
  owner: { select: crmOwnerSelect },
  salon: {
    select: {
      id: true,
      name: true,
      city: true,
      isBioDiamond: true,
      status: true,
    },
  },
  tags: { include: { tag: true } },
  _count: {
    select: {
      contacts: true,
      leads: true,
      deals: true,
      activities: true,
    },
  },
} as const;

export const crmContactInclude = {
  owner: { select: crmOwnerSelect },
  company: {
    select: {
      id: true,
      name: true,
      type: true,
      city: true,
    },
  },
  user: {
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      phone: true,
    },
  },
  tags: { include: { tag: true } },
  _count: {
    select: {
      leads: true,
      deals: true,
      activities: true,
    },
  },
} as const;

export const crmLeadInclude = {
  owner: { select: crmOwnerSelect },
  company: { select: { id: true, name: true, type: true } },
  contact: {
    select: { id: true, firstName: true, lastName: true, email: true },
  },
  _count: { select: { deals: true, activities: true } },
} as const;

export const crmDealInclude = {
  owner: { select: crmOwnerSelect },
  company: { select: { id: true, name: true, type: true } },
  contact: {
    select: { id: true, firstName: true, lastName: true, email: true },
  },
  lead: { select: { id: true, title: true, status: true } },
  _count: { select: { activities: true } },
} as const;

export const crmActivityInclude = {
  createdBy: { select: crmOwnerSelect },
  company: { select: { id: true, name: true } },
  contact: {
    select: { id: true, firstName: true, lastName: true },
  },
  lead: { select: { id: true, title: true } },
  deal: { select: { id: true, title: true, stage: true } },
} as const;
