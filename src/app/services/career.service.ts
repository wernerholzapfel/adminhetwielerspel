import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from 'src/environments/environment';

@Injectable({
  providedIn: 'root'
})
export class CareerService {

  constructor(private http: HttpClient) { }

  updateCareer(): Observable<any> {
    return this.http.get<any>(`${environment.apiBaseUrl}/prediction-score/career/updateall`);
  }
}
