import { CanDeactivateFn } from '@angular/router';

export interface ConfirmFormPageExit {
  canLeavePage(): boolean | Promise<boolean>;
}

export const confirmFormPageExitGuard: CanDeactivateFn<ConfirmFormPageExit> = (component) =>
  component.canLeavePage();
