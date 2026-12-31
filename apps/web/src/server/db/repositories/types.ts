export interface Place {
  id: string;
  type: string;
  parentId: string | null;
  name: string;
  slug: string;
  lat: number | null;
  lng: number | null;
  timezone: string | null;
  anchorName: string | null;
  createdAt: Date;
}

export interface Spot {
  id: string;
  placeId: string;
  slug: string;
  name: string;
  category: string;
  hook: string | null;
  description: string;
  lat: number | null;
  lng: number | null;
  durationMin: number | null;
  durationMax: number | null;
  hoursJson: unknown | null;
  closedDays: string[] | null;
  seasons: string[] | null;
  avoidNote: string | null;
  ratingAvg: number | null;
  ratingCount: number;
  status: string;
  createdAt: Date;
}

export interface Cost {
  id: string;
  spotId: string;
  visitorType: string;
  label: string;
  amountMin: number | null;
  amountMax: number | null;
  currency: string;
  taxesExtra: boolean;
  note: string | null;
}

export interface Verification {
  id: string;
  entityType: string;
  entityId: string;
  verifiedAt: Date | null;
  sourceUrl: string | null;
  verifiedBy: string | null;
  status: string;
}
