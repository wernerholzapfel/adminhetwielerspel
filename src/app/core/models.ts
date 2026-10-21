// Vormen van de API-responses (wielrenapi). Alleen de velden die het admin-portaal gebruikt.

export interface Tour {
  id: string;
  tourName: string;
  startDate: string;
  endDate: string;
  deadline?: string | null;
  isActive?: boolean;
  hasEnded?: boolean;
}

export interface TourInput {
  tourName: string;
  startDate: string;
  endDate: string;
  deadline?: string | null;
  isActive?: boolean;
  hasEnded?: boolean;
}

export interface Team {
  id: string;
  teamName: string;
  teamNameShort: string;
  country: string;
  teamAbbreviation: string;
  /** Alleen bij `teams/tour/:id`: de renners van deze ploeg in de ronde. */
  tourRiders?: TourRider[];
  /** Alleen bij `teams/admin/tour/:id`: doet de ploeg mee aan de ronde. */
  selected?: boolean;
}

export interface Rider {
  id: string;
  firstName: string;
  firstNameShort: string;
  initials: string;
  surName: string;
  surNameShort: string;
  nationality: string;
  dateOfBirth: string;
  isActive: boolean;
}

export type RiderInput = Omit<Rider, 'id'>;

export interface TourRider {
  id: string;
  waarde: number;
  isOut?: boolean;
  rider: Rider;
  team?: Pick<Team, 'id'> & Partial<Team>;
  latestEtappe?: Pick<Etappe, 'id'> | null;
}

export const STAGE_TYPES = ['vlak', 'heuvel', 'berg', 'tijdrit'] as const;
export type StageType = (typeof STAGE_TYPES)[number];

export interface Etappe {
  id: string;
  etappeNumber: number;
  etappeName: string;
  /** `YYYY-MM-DD` */
  date: string;
  type?: StageType | null;
  isDriven?: boolean;
}

export interface EtappeInput {
  etappeNumber: number;
  etappeName: string;
  date: string;
  type?: StageType | null;
}

export interface Classification {
  id?: string;
  position: number;
  tour: Pick<Tour, 'id'>;
  tourrider: TourRider;
  etappe?: Pick<Etappe, 'id'>;
}

/** Wat de API nodig heeft om een uitslagregel op te slaan. */
export interface ClassificationInput {
  position: number;
  tour: Pick<Tour, 'id'>;
  tourrider: Pick<TourRider, 'id'>;
  etappe?: Pick<Etappe, 'id'>;
}

export type ClassificationEndpoint =
  | 'tourclassifications'
  | 'mountainclassifications'
  | 'pointsclassifications'
  | 'youthclassifications';

export interface Headline {
  id?: string;
  title: string;
  text: string;
  isActive: boolean;
  createdDate?: string;
  tour?: Pick<Tour, 'id'>;
}

/** Eén rij uit `predictions/state/:tourId`; de aantallen komen als string uit Postgres. */
export interface PredictionState {
  id: string;
  displayName: string;
  teamName: string;
  renners: string;
  meesterknecht: string;
  beschermderenner: string;
  waterdrager: string;
  joker: string;
  totaalRenners: string;
  waardeRenners: string | null;
  waardeMeesterknecht: string | null;
  waardeBeschermderenner: string | null;
  waardeWaterdrager: string | null;
  waardeJoker: string | null;
}

/** Uit `tourriders/details/:tourId`; alleen gebruikt om te tellen hoe vaak een renner gekozen is. */
export interface TourRiderDetail {
  id: string;
  predictions?: unknown[];
}
