import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class DriveService {
  private api = 'https://localhost:5001/api/drive';

  constructor(private http: HttpClient) {}

  list(path: string) {
    return this.http.get<any[]>(`${this.api}/list?path=${path}`);
  }

  upload(path: string, file: File) {
    const form = new FormData();
    form.append('file', file);
    return this.http.post(`${this.api}/upload?path=${path}`, form);
  }

  createFolder(path: string) {
    return this.http.post(`${this.api}/create-folder?path=${path}`, {});
  }

  delete(path: string) {
    return this.http.delete(`${this.api}/delete?path=${path}`);
  }

  rename(oldPath: string, newPath: string) {
    return this.http.post(`${this.api}/rename?oldPath=${oldPath}&newPath=${newPath}`, {});
  }

  copy(src: string, dest: string) {
    return this.http.post(`${this.api}/copy?source=${src}&destination=${dest}`, {});
  }

  move(src: string, dest: string) {
    return this.http.post(`${this.api}/move?source=${src}&destination=${dest}`, {});
  }
}


// currentPath = '';

// load() {
//   this.drive.list(this.currentPath).subscribe(res => this.items = res);
// }

// upload(event: any) {
//   const file = event.target.files[0];
//   this.drive.upload(this.currentPath, file).subscribe(() => this.load());
// }

// clipboard = { path: '', action: '' };

// cut(item) {
//   this.clipboard = { path: item.fullPath, action: 'cut' };
// }

// copy(item) {
//   this.clipboard = { path: item.fullPath, action: 'copy' };
// }

// paste() {
//   if (this.clipboard.action === 'cut')
//     this.drive.move(this.clipboard.path, this.currentPath).subscribe();
//   else
//     this.drive.copy(this.clipboard.path, this.currentPath).subscribe();
// }


