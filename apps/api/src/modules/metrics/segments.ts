export interface CompanyUsage {
  id: string;
  name: string;
  bookedHours: number;
  previousBookedHours: number;
  bookings: number;
  cancelledBookings: number;
}

export interface HeatmapCell {
  weekday: number;
  startTime: string;
  occupancyRate: number;
}

export type Segment = 'top' | 'declining' | 'low_usage' | 'high_cancellation';

export interface SegmentCompany {
  id: string;
  name: string;
  bookedHours: number;
  previousBookedHours: number;
  cancellationRate: number;
}

export interface SegmentResult {
  segment: Segment;
  suggestedAction: string;
  companies: SegmentCompany[];
}

export const SEGMENT_THRESHOLDS = {
  topShare: 0.25,
  decliningRatio: 0.7,
  lowUsageShareOfAverage: 0.25,
  highCancellationRate: 0.25,
  highCancellationMinBookings: 4,
  lowOccupancySlots: 3,
} as const;

const SUGGESTED_ACTIONS: Record<Segment, string> = {
  top: 'loyalty_discount',
  declining: 'retention_offer',
  low_usage: 'reactivation_incentive',
  high_cancellation: 'cancellation_policy_review',
};

function cancellationRate(company: CompanyUsage): number {
  return company.bookings === 0 ? 0 : company.cancelledBookings / company.bookings;
}

function toSegmentCompany(company: CompanyUsage): SegmentCompany {
  return {
    id: company.id,
    name: company.name,
    bookedHours: company.bookedHours,
    previousBookedHours: company.previousBookedHours,
    cancellationRate: cancellationRate(company),
  };
}

export function classifySegments(companies: CompanyUsage[]): SegmentResult[] {
  const byHours = [...companies].sort(
    (a, b) => b.bookedHours - a.bookedHours || a.name.localeCompare(b.name),
  );
  const topCount = Math.max(1, Math.ceil(companies.length * SEGMENT_THRESHOLDS.topShare));
  const top = new Set(byHours.slice(0, topCount).filter((company) => company.bookedHours > 0));
  const average =
    companies.reduce((total, company) => total + company.bookedHours, 0) /
    Math.max(companies.length, 1);

  const members: Record<Segment, (company: CompanyUsage) => boolean> = {
    top: (company) => top.has(company),
    declining: (company) =>
      company.previousBookedHours > 0 &&
      company.bookedHours <= company.previousBookedHours * SEGMENT_THRESHOLDS.decliningRatio,
    low_usage: (company) =>
      company.bookedHours === 0 ||
      company.bookedHours < average * SEGMENT_THRESHOLDS.lowUsageShareOfAverage,
    high_cancellation: (company) =>
      company.bookings >= SEGMENT_THRESHOLDS.highCancellationMinBookings &&
      cancellationRate(company) >= SEGMENT_THRESHOLDS.highCancellationRate,
  };

  return (Object.keys(SUGGESTED_ACTIONS) as Segment[]).map((segment) => ({
    segment,
    suggestedAction: SUGGESTED_ACTIONS[segment],
    companies: byHours.filter(members[segment]).map(toSegmentCompany),
  }));
}

export function lowestOccupancySlots(cells: HeatmapCell[]): HeatmapCell[] {
  return [...cells]
    .sort(
      (a, b) =>
        a.occupancyRate - b.occupancyRate ||
        a.weekday - b.weekday ||
        a.startTime.localeCompare(b.startTime),
    )
    .slice(0, SEGMENT_THRESHOLDS.lowOccupancySlots);
}
