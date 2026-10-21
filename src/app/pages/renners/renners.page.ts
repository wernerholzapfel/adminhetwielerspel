import { Component, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { IonModal } from '@ionic/angular';
import { BehaviorSubject, combineLatest, Observable, of, Subject, switchMap, takeUntil } from 'rxjs';
import { IRider, IPostRider } from 'src/app/models/rider.model';
import { ITeam } from 'src/app/models/team.model';
import { ITourrider } from 'src/app/models/tourriders.model';
import { RiderService } from 'src/app/services/rider.service';
import { TeamService } from 'src/app/services/team.service';
import { UiService } from 'src/app/services/ui.service';
import { OverlayEventDetail } from '@ionic/core/components';

@Component({
  selector: 'app-renners',
  templateUrl: './renners.page.html',
  styleUrls: ['./renners.page.scss'],
})
export class RennersPage implements OnInit, OnDestroy {
  @ViewChild(IonModal) modal: IonModal;
  constructor(private teamService: TeamService,
    private uiService: UiService,
    private riderService: RiderService) { }


  unsubscribe!: Subject<void>;

  teams$: Observable<ITeam[]> = new Observable<[]>
  riders: IRider[] = [];
  alreadySelectedRiderIds: string[] = []
  teams: ITeam[] = [];
  newRider: IPostRider

  ngOnInit() {
    this.setupinitNewRiderObject();
    this.unsubscribe = new Subject<void>();

    this.teams$ = this.uiService.selectedTour
        .pipe(switchMap(tour => {
          return tour.id ? this.teamService.getTeamsForTour(tour.id) : of([])
        }))

    this.teams$.pipe(takeUntil(this.unsubscribe)).subscribe(teams => {
      this.teams = teams;
      this.alreadySelectedRiderIds = teams.reduce((accumulator: ITourrider[], currentValue) => {
        return [...accumulator, ...currentValue.tourRiders]
      }, []).map(tourrider => tourrider.rider.id)
    })


    this.uiService.selectedTour.pipe(switchMap(tour => {
      return tour.id ? this.riderService.getRiders() : of([])
    })).pipe(takeUntil(this.unsubscribe))
      .subscribe(response => {
        this.riders = response;
      })
  }

  addRiderToAlreadySelected(rider: IRider) {
    this.alreadySelectedRiderIds = this.alreadySelectedRiderIds ?
      [...this.alreadySelectedRiderIds, rider.id] :
      this.alreadySelectedRiderIds
  }
  removeRiderFromAlreadySelected(rider: IRider) {
    this.alreadySelectedRiderIds = this.alreadySelectedRiderIds ?
      this.alreadySelectedRiderIds.filter(item => item !== rider.id):
      this.alreadySelectedRiderIds
  }

  trackByTeamId(index: number, item: ITeam) {
    return item ? item.id && item.tourRiders.length : undefined;
  }
  
  ngOnDestroy(): void {
    this.unsubscribe.next();
    this.unsubscribe.unsubscribe();
  }

  cancel() {
    this.newRider = {}
     this.modal.dismiss(null, 'cancel');
    
  }

  confirm() {
    this.modal.dismiss('newrider', 'confirm');
  }

  onWillDismiss(event: Event) {
    const ev = event as CustomEvent<OverlayEventDetail<string>>;
    if (ev.detail.role === 'confirm') {
      this.riderService.createRider(this.newRider).subscribe(response => {
        this.uiService.presentToast("Renner succesvol opgeslagen")
        this.setupinitNewRiderObject
      })
    }
  }

  setupinitNewRiderObject() {
    this.newRider = {
      firstName: '',
      firstNameShort: '',
      initials: '',
      surName: '',
      nationality: '',
      surNameShort: '',
      dateOfBirth: new Date(),
      isActive: false
    }
  }
}
