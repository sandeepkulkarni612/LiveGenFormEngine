import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class UserProfileStateService {

  private photoSubject = new BehaviorSubject<string | null>(
    localStorage.getItem('userProfilePhoto') || null
  );
  private nameSubject = new BehaviorSubject<string>(
    localStorage.getItem('userDisplayName') || ''
  );
  private roleIdSubject = new BehaviorSubject<string>(
    localStorage.getItem('userRoleId') || ''
  );
  private roleNameSubject = new BehaviorSubject<string>(
    localStorage.getItem('userRoleName') || ''
  );

  photo$ = this.photoSubject.asObservable();
  name$ = this.nameSubject.asObservable();
  roleId$ = this.roleIdSubject.asObservable();
  roleName$ = this.roleNameSubject.asObservable();

  setPhoto(base64: string | null) {
    const value = base64 || null;
    this.photoSubject.next(value);
    if (value) {
      localStorage.setItem('userProfilePhoto', value);
    } else {
      localStorage.removeItem('userProfilePhoto');
    }
  }

  setName(name: string) {
    const value = (name || '').trim();
    this.nameSubject.next(value);
    localStorage.setItem('userDisplayName', value);
  }

  setRole(roleId: string, roleName: string) {
    this.roleIdSubject.next(roleId || '');
    this.roleNameSubject.next(roleName || '');
    localStorage.setItem('userRoleId', roleId || '');
    localStorage.setItem('userRoleName', roleName || '');
  }

  getRoleName(): string {
    return this.roleNameSubject.getValue();
  }

  getRoleId(): string {
    return this.roleIdSubject.getValue();
  }
}
