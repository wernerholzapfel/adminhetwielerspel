import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  Classification,
  ClassificationEndpoint,
  ClassificationInput,
  Etappe,
  EtappeInput,
  Headline,
  PredictionState,
  Rider,
  RiderInput,
  Team,
  Tour,
  TourInput,
  TourRider,
  TourRiderDetail,
} from './models';

export type ScoreKind = 'algemeen' | 'berg' | 'punten' | 'jongeren';

/** Alle REST-calls naar de Wielerspel-API op één plek. */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBaseUrl;

  // Rondes
  tours(): Observable<Tour[]> {
    return this.http.get<Tour[]>(`${this.base}/tours`);
  }
  activeTour(): Observable<Tour | null> {
    return this.http.get<Tour | null>(`${this.base}/tour/active`);
  }
  createTour(body: TourInput): Observable<Tour> {
    return this.http.post<Tour>(`${this.base}/tours`, body);
  }
  updateTour(id: string, body: Partial<TourInput>): Observable<Tour> {
    return this.http.patch<Tour>(`${this.base}/tours/${id}`, body);
  }

  // Ploegen
  /** Ploegen van de ronde, met hun renners in die ronde. */
  teamsForTour(tourId: string): Observable<Team[]> {
    return this.http.get<Team[]>(`${this.base}/teams/tour/${tourId}`);
  }
  /** Alle ploegen, met `selected` als ze in de ronde zitten. */
  allTeams(tourId: string): Observable<Team[]> {
    return this.http.get<Team[]>(`${this.base}/teams/admin/tour/${tourId}`);
  }
  setTeams(tour: Pick<Tour, 'id'>, teamIds: string[]): Observable<Tour> {
    return this.http.post<Tour>(`${this.base}/tours/setteams`, {
      tour: { id: tour.id },
      teams: teamIds.map(id => ({ id })),
    });
  }

  // Renners
  riders(): Observable<Rider[]> {
    return this.http.get<Rider[]>(`${this.base}/riders`);
  }
  createRider(body: RiderInput): Observable<Rider> {
    return this.http.post<Rider>(`${this.base}/riders`, body);
  }
  tourRiders(tourId: string): Observable<TourRider[]> {
    return this.http.get<TourRider[]>(`${this.base}/tourriders/tour/${tourId}`);
  }
  tourRiderDetails(tourId: string): Observable<TourRiderDetail[]> {
    return this.http.get<TourRiderDetail[]>(`${this.base}/tourriders/details/${tourId}`);
  }
  addTourRider(tourId: string, teamId: string, riderId: string, waarde: number): Observable<TourRider> {
    return this.http.post<TourRider>(`${this.base}/tourriders`, {
      tour: { id: tourId },
      team: { id: teamId },
      rider: { id: riderId },
      waarde,
    });
  }
  /** Gedeeltelijke update; de API zet alleen de meegestuurde velden. */
  updateTourRider(body: { id: string; waarde?: number; isOut?: boolean; latestEtappe?: { id: string } | null }) {
    return this.http.put<unknown>(`${this.base}/tourriders`, body);
  }
  /** Vervangt de renner op deze plek; teams van deelnemers krijgen de nieuwe renner. */
  replaceTourRider(id: string, riderId: string) {
    return this.http.put<{ tourrider: TourRider; teams: number }>(`${this.base}/tourriders/${id}/rider`, { riderId });
  }
  deleteTourRider(id: string) {
    return this.http.delete<unknown>(`${this.base}/tourriders/${id}`);
  }

  // Etappes
  etappes(tourId: string): Observable<Etappe[]> {
    return this.http.get<Etappe[]>(`${this.base}/etappes/tour/${tourId}`);
  }
  createEtappe(tourId: string, body: EtappeInput): Observable<Etappe> {
    return this.http.post<Etappe>(`${this.base}/etappes`, { ...body, tour: { id: tourId } });
  }
  updateEtappe(id: string, body: Partial<EtappeInput>): Observable<Etappe> {
    return this.http.patch<Etappe>(`${this.base}/etappes/${id}`, body);
  }

  // Uitslagen en klassementen
  stageClassifications(etappeId: string): Observable<Classification[]> {
    return this.http.get<Classification[]>(`${this.base}/stageclassifications/${etappeId}`);
  }
  saveStageClassifications(body: ClassificationInput[]) {
    return this.http.post<unknown>(`${this.base}/stageclassifications`, body);
  }
  classifications(endpoint: ClassificationEndpoint, tourId: string): Observable<Classification[]> {
    return this.http.get<Classification[]>(`${this.base}/${endpoint}/${tourId}`);
  }
  saveClassifications(endpoint: ClassificationEndpoint, body: ClassificationInput[]) {
    return this.http.post<unknown>(`${this.base}/${endpoint}`, body);
  }

  // Scores en stand
  updateStageScore(tourId: string, etappeId: string) {
    return this.http.put<unknown>(`${this.base}/prediction-score/etappe/${tourId}/${etappeId}`, {});
  }
  updateScore(kind: ScoreKind, tourId: string) {
    return this.http.put<unknown>(`${this.base}/prediction-score/${kind}/${tourId}`, {});
  }
  invalidateCache() {
    return this.http.put<unknown>(`${this.base}/participants/cache`, {});
  }
  updateFinished(tourId: string) {
    return this.http.put<unknown>(`${this.base}/notification/last-updated/${tourId}`, {});
  }
  sendNotification() {
    return this.http.post<unknown>(`${this.base}/notification`, null);
  }
  updateCareer() {
    return this.http.get<unknown>(`${this.base}/prediction-score/career/updateall`);
  }

  // Deelnemers en headlines
  predictionState(tourId: string): Observable<PredictionState[]> {
    return this.http.get<PredictionState[]>(`${this.base}/predictions/state/${tourId}`);
  }
  headlines(tourId: string): Observable<Headline[]> {
    return this.http.get<Headline[]>(`${this.base}/headlines/${tourId}`);
  }
  saveHeadline(body: Headline): Observable<Headline> {
    return this.http.post<Headline>(`${this.base}/headlines`, body);
  }
}
