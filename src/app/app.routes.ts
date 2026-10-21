import { Routes } from '@angular/router';
import { adminGuard } from './core/admin.guard';
import { Shell } from './shared/shell';

export const routes: Routes = [
  { path: 'login', loadComponent: () => import('./pages/login/login').then(m => m.LoginPage) },
  {
    path: '',
    component: Shell,
    canActivate: [adminGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'overzicht' },
      { path: 'overzicht', loadComponent: () => import('./pages/overzicht/overzicht').then(m => m.OverzichtPage) },
      { path: 'ronde', loadComponent: () => import('./pages/ronde/ronde').then(m => m.RondePage) },
      { path: 'ploegen', loadComponent: () => import('./pages/ploegen/ploegen').then(m => m.PloegenPage) },
      { path: 'renners', loadComponent: () => import('./pages/renners/renners').then(m => m.RennersPage) },
      { path: 'etappes', loadComponent: () => import('./pages/etappes/etappes').then(m => m.EtappesPage) },
      { path: 'uitslag', loadComponent: () => import('./pages/uitslag/uitslag').then(m => m.UitslagPage) },
      { path: 'uitslag/:etappeId', loadComponent: () => import('./pages/uitslag/uitslag').then(m => m.UitslagPage) },
      {
        path: 'klassementen',
        loadComponent: () => import('./pages/klassementen/klassementen').then(m => m.KlassementenPage),
      },
      { path: 'deelnemers', loadComponent: () => import('./pages/deelnemers/deelnemers').then(m => m.DeelnemersPage) },
      { path: 'headlines', loadComponent: () => import('./pages/headlines/headlines').then(m => m.HeadlinesPage) },
      { path: 'beheer', loadComponent: () => import('./pages/beheer/beheer').then(m => m.BeheerPage) },
    ],
  },
  { path: '**', redirectTo: '' },
];
