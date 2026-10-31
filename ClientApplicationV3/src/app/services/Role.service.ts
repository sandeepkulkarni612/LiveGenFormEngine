import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { AuthService } from './AuthService';
import { EnvService } from './EnvService';
import { UtilityHelperService } from '../utils/UtilityHelper.service';

@Injectable({ providedIn: 'root' })
export class RoleService {

  constructor(
    private http: HttpClient,
    private authService: AuthService,
    private envService: EnvService,
    private utilityHelper: UtilityHelperService
  ) {}

  private get headers() {
    return this.authService.getJwtToken();
  }

  private base = () => `${this.envService.siteUrl}/api/Role`;

  getAllRoles(): Promise<any[]> {
    return new Promise((resolve, reject) => {
      this.http.get<any>(`${this.base()}/GetAllRoles`, { headers: this.headers }).subscribe({
        next: (res: any) => resolve(this.utilityHelper.toCamelCaseKeys(res)?.apiData ?? []),
        error: reject
      });
    });
  }

  createRole(data: any): Promise<any> {
    return new Promise((resolve, reject) => {
      this.http.post<any>(`${this.base()}/CreateRole`, data, { headers: this.headers }).subscribe({
        next: (res: any) => resolve(this.utilityHelper.toCamelCaseKeys(res)?.apiData),
        error: reject
      });
    });
  }

  updateRole(data: any): Promise<any> {
    return new Promise((resolve, reject) => {
      this.http.put<any>(`${this.base()}/UpdateRole`, data, { headers: this.headers }).subscribe({
        next: (res: any) => resolve(this.utilityHelper.toCamelCaseKeys(res)?.apiData),
        error: reject
      });
    });
  }

  deleteRole(recordId: string): Promise<any> {
    return new Promise((resolve, reject) => {
      this.http.delete<any>(`${this.base()}/DeleteRole/${recordId}`, { headers: this.headers }).subscribe({
        next: (res: any) => resolve(this.utilityHelper.toCamelCaseKeys(res)?.apiData),
        error: reject
      });
    });
  }

  getFormAccess(roleId: string): Promise<any[]> {
    return new Promise((resolve, reject) => {
      this.http.get<any>(`${this.base()}/GetFormAccess/${roleId}`, { headers: this.headers }).subscribe({
        next: (res: any) => resolve(this.utilityHelper.toCamelCaseKeys(res)?.apiData ?? []),
        error: reject
      });
    });
  }
  getMyFormPermissions(formCode: string): Promise<{
    canInsert: boolean;
    canUpdate: boolean;
    canDelete: boolean;
    canShowActionMenu: boolean;
    canViewMenu: boolean;
    canEditMenu: boolean;
    canShareMenu: boolean;
    canGenerateQrMenu: boolean;
    canEmailMenu: boolean;
    canCopyMenu: boolean;
    canGeneratePdfMenu: boolean;
    canExportExcelMenu: boolean;
    canExportWordMenu: boolean;
    canExportImageMenu: boolean;
    canExportRtfMenu: boolean;
    canSendToMobileMenu: boolean;
  }> {
    return new Promise((resolve, reject) => {
      this.http.get<any>(`${this.base()}/GetMyFormPermissions/${encodeURIComponent(formCode)}`, { headers: this.headers }).subscribe({
        next: (res: any) => {
          const permissions = this.utilityHelper.toCamelCaseKeys(res)?.apiData ?? {};
          resolve({
            canInsert: permissions.canInsert === true,
            canUpdate: permissions.canUpdate === true,
            canDelete: permissions.canDelete === true,
            canShowActionMenu: permissions.canShowActionMenu === true,
            canViewMenu: permissions.canViewMenu === true,
            canEditMenu: permissions.canEditMenu === true,
            canShareMenu: permissions.canShareMenu === true,
            canGenerateQrMenu: permissions.canGenerateQrMenu === true,
            canEmailMenu: permissions.canEmailMenu === true,
            canCopyMenu: permissions.canCopyMenu === true,
            canGeneratePdfMenu: permissions.canGeneratePdfMenu === true,
            canExportExcelMenu: permissions.canExportExcelMenu === true,
            canExportWordMenu: permissions.canExportWordMenu === true,
            canExportImageMenu: permissions.canExportImageMenu === true,
            canExportRtfMenu: permissions.canExportRtfMenu === true,
            canSendToMobileMenu: permissions.canSendToMobileMenu === true
          });
        },
        error: reject
      });
    });
  }

  saveFormAccess(roleId: string, formCodes: string[], accessEntries?: Array<{
    formCode: string;
    canInsert: boolean;
    canUpdate: boolean;
    canDelete: boolean;
    canShowActionMenu: boolean;
    canViewMenu: boolean;
    canEditMenu: boolean;
    canShareMenu: boolean;
    canGenerateQrMenu: boolean;
    canEmailMenu: boolean;
    canCopyMenu: boolean;
    canGeneratePdfMenu: boolean;
    canExportExcelMenu: boolean;
    canExportWordMenu: boolean;
    canExportImageMenu: boolean;
    canExportRtfMenu: boolean;
    canSendToMobileMenu: boolean;
  }>): Promise<any> {
    return new Promise((resolve, reject) => {
      this.http.post<any>(
        `${this.base()}/SaveFormAccess`,
        { RoleId: roleId, FormCodes: formCodes, AccessEntries: accessEntries ?? [] },
        { headers: this.headers }
      ).subscribe({
        next: (res: any) => resolve(this.utilityHelper.toCamelCaseKeys(res)?.apiData),
        error: reject
      });
    });
  }

  getAllUsersWithRoles(): Promise<any[]> {
    return new Promise((resolve, reject) => {
      this.http.get<any>(`${this.base()}/GetAllUsersWithRoles`, { headers: this.headers }).subscribe({
        next: (res: any) => resolve(this.utilityHelper.toCamelCaseKeys(res)?.apiData ?? []),
        error: reject
      });
    });
  }

  // Returns ["ALL"] for admin/no-role, or the allowed sidebar/form codes for non-admin.
  getMyStaticFormCodes(): Promise<string[]> {
    return new Promise((resolve, reject) => {
      this.http.get<any>(`${this.base()}/GetMyStaticFormCodes`, { headers: this.headers }).subscribe({
        next: (res: any) => resolve(res?.apiData ?? ['ALL']),
        error: () => resolve(['ALL']) // fail-safe: show all on error
      });
    });
  }

  assignRoleToUser(userRecordId: string, roleId: string | null): Promise<any> {
    return new Promise((resolve, reject) => {
      this.http.post<any>(
        `${this.base()}/AssignRoleToUser`,
        { UserRecordId: userRecordId, RoleId: roleId ?? '' },
        { headers: this.headers }
      ).subscribe({
        next: (res: any) => resolve(this.utilityHelper.toCamelCaseKeys(res)?.apiData),
        error: reject
      });
    });
  }
}


