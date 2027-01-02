import { ChangeDetectorRef } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { of } from 'rxjs';
import { AIService } from '../../services/AI.service';
import { DriveService } from '../../services/Drive.service';
import { PageTitleService } from '../../services/PageTitle.service';
import { ToastrNotificationService } from '../../services/ToastrNotification.service';
import { CloudDriveComponent } from './cloud-drive.component';

describe('CloudDriveComponent file transfers', () => {
  function createComponent() {
    const driveService = {
      copyBatch: vi.fn().mockReturnValue(of({ succeeded: ['Source/report.pdf'], failed: [] })),
      moveBatch: vi.fn().mockReturnValue(of({ succeeded: ['Source/report.pdf'], failed: [] })),
      list: vi.fn().mockReturnValue(of([])),
      createFolder: vi.fn().mockReturnValue(of({ message: 'Folder created' })),
      storageInfo: vi.fn().mockReturnValue(of({}))
    };
    const toastr = {
      showSuccess: vi.fn(),
      showWarning: vi.fn(),
      showError: vi.fn()
    };
    const cdr = { detectChanges: vi.fn() };

    const component = new CloudDriveComponent(
      driveService as unknown as DriveService,
      {} as DomSanitizer,
      { setTitle: vi.fn() } as unknown as PageTitleService,
      cdr as unknown as ChangeDetectorRef,
      {} as AIService,
      toastr as unknown as ToastrNotificationService
    );

    return { component, driveService, toastr, cdr };
  }

  it('opens the per-item action menu immediately and closes it on outside click or Escape', () => {
    const { component, cdr } = createComponent();
    const file = { name: 'Reports', isFolder: true };
    component.currentPath = 'Archive';

    component.toggleActionMenu(file);
    expect(component.isActionMenuOpen(file)).toBe(true);
    expect(component.openActionMenuPath).toBe('Archive/Reports');
    expect(cdr.detectChanges).toHaveBeenCalled();

    component.closeActionMenuOnOutsideClick();
    expect(component.isActionMenuOpen(file)).toBe(false);
    component.toggleActionMenu(file);
    component.closeActionMenuOnEscape();
    expect(component.isActionMenuOpen(file)).toBe(false);
  });

  it('dispatches Copy to for the item whose action menu was opened', () => {
    const { component } = createComponent();
    const file = { name: 'report.pdf', isFolder: false };
    component.currentPath = 'Source';

    component.runFileAction('copyTo', file);

    expect(component.transferDialogOpen).toBe(true);
    expect(component.transferSourcePaths).toEqual(['Source/report.pdf']);
    expect(component.openActionMenuPath).toBeNull();
  });

  it('pastes from a file action menu into the containing folder', () => {
    const { component, driveService } = createComponent();
    component.currentPath = 'Destination';
    component.clipboardItems = [{ path: 'Source/report.pdf', name: 'report.pdf' }];
    component.clipboardMode = 'copy';

    component.runFileAction('paste', { name: 'existing.pdf', isFolder: false });

    expect(driveService.copyBatch).toHaveBeenCalledWith(
      ['Source/report.pdf'],
      'Destination'
    );
  });

  it('pastes copied selections into the currently open folder', () => {
    const { component, driveService } = createComponent();
    component.currentPath = 'Source';
    component.files = [{ name: 'report.pdf', isFolder: false, selected: true }];

    component.copySelected();
    component.currentPath = 'Destination';
    component.pasteClipboard();

    expect(driveService.copyBatch).toHaveBeenCalledWith(
      ['Source/report.pdf'],
      'Destination'
    );
    expect(component.clipboardItems).toHaveLength(1);
    expect(component.clipboardMode).toBe('copy');
  });

  it('clears successfully moved cut items from the clipboard after paste', () => {
    const { component, driveService } = createComponent();
    component.currentPath = 'Source';
    component.files = [{ name: 'report.pdf', isFolder: false, selected: true }];

    component.cutSelected();
    component.currentPath = 'Destination';
    component.pasteClipboard();

    expect(driveService.moveBatch).toHaveBeenCalledWith(
      ['Source/report.pdf'],
      'Destination'
    );
    expect(component.clipboardItems).toHaveLength(0);
    expect(component.clipboardMode).toBeNull();
  });

  it('copies or moves selected items to the requested relative folder', () => {
    const copy = createComponent();
    copy.component.currentPath = 'Source';
    copy.component.files = [{ name: 'report.pdf', isFolder: false, selected: true }];
    copy.component.openTransferDialog('copy');
    copy.component.destinationPath = 'Archive/Reports';
    copy.component.confirmTransfer();
    expect(copy.driveService.copyBatch).toHaveBeenCalledWith(
      ['Source/report.pdf'],
      'Archive/Reports'
    );

    const move = createComponent();
    move.component.currentPath = 'Source';
    move.component.files = [{ name: 'report.pdf', isFolder: false, selected: true }];
    move.component.openTransferDialog('move');
    move.component.destinationPath = 'Archive/Reports';
    move.component.confirmTransfer();
    expect(move.driveService.moveBatch).toHaveBeenCalledWith(
      ['Source/report.pdf'],
      'Archive/Reports'
    );
  });

  it('shows only folders and supports browsing and creating a destination folder', () => {
    const { component, driveService } = createComponent();
    component.files = [{ name: 'report.pdf', isFolder: false, selected: true }];
    driveService.list.mockReturnValue(of([
      { name: 'Archive', isFolder: true },
      { name: 'readme.txt', isFolder: false }
    ]));

    component.openTransferDialog('copy');
    expect(component.destinationFolders.map(folder => folder.name)).toEqual(['Archive']);

    component.navigateDestinationInto('Archive');
    expect(driveService.list).toHaveBeenLastCalledWith('Archive');
    component.newDestinationFolderName = 'Reports';
    component.createDestinationFolder();

    expect(driveService.createFolder).toHaveBeenCalledWith('Archive/Reports');
    expect(component.destinationPath).toBe('Archive/Reports');
  });

  it('rejects destination folder names containing path traversal', () => {
    const { component, driveService } = createComponent();
    component.files = [{ name: 'report.pdf', isFolder: false, selected: true }];

    component.openTransferDialog('copy');
    component.newDestinationFolderName = '../another-user';
    component.createDestinationFolder();

    expect(driveService.createFolder).not.toHaveBeenCalled();
    expect(component.destinationError).toContain('folder name');
  });
});
