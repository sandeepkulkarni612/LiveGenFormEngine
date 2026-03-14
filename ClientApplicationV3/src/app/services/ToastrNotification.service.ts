import { Injectable } from '@angular/core';
import { ToastrService } from 'ngx-toastr';


@Injectable({
    providedIn: 'root',
})
export class ToastrNotificationService {
    constructor(private toastr: ToastrService) { }

    showSuccess(message: string, title: string = 'Success'): void {
        this.toastr.success(message, title, {
            timeOut: 3000,
            progressBar: true,
            progressAnimation: 'increasing',
            positionClass: 'toast-top-right',
            easing: 'ease-in-out',
            easeTime: 300,
        });
    }



    showError(message: string, title: string = 'Error'): void {
        this.toastr.error(message, title, {
            timeOut: 3000,
            progressBar: true,
            progressAnimation: 'decreasing',
            positionClass: 'toast-top-right',
            easing: 'ease-in-out',
            easeTime: 300,
        });
    }

    showInfo(message: string, title: string = 'Info'): void {
        this.toastr.info(message, title, {
            timeOut: 3000,
            progressBar: true,
            progressAnimation: 'increasing',
            positionClass: 'toast-top-right',
            easing: 'ease-in-out',
            easeTime: 300,
        });
    }

    showWarning(message: string, title: string = 'Warning'): void {
        this.toastr.warning(message, title, {
            timeOut: 3000,
            progressBar: true,
            progressAnimation: 'increasing',
            positionClass: 'toast-top-right',
            easing: 'ease-in-out',
            easeTime: 300,
        });
    }

    singleLineToasterMessage(sendMeApiResultMessage: string): void {
        debugger;
        if (!sendMeApiResultMessage) {
            return;
        }
        const messageType = sendMeApiResultMessage.toString().substring(0, sendMeApiResultMessage.lastIndexOf(':')).trim();
        const userMessage = sendMeApiResultMessage.substring(sendMeApiResultMessage.lastIndexOf(':') + 1).trim();

        switch (messageType) {
            case 'Success':
                this.showSuccess(userMessage, messageType);
                break;
            case 'Error':
                this.showError(userMessage, messageType);
                break;
            case 'Info':
                this.showInfo(userMessage, messageType);
                break;
            case 'Warning':
                this.showWarning(userMessage, messageType);
                break;
            default:
                this.toastr.info(userMessage, 'Notification', {
                    timeOut: 3000,
                    progressBar: true,
                    progressAnimation: 'increasing',
                    positionClass: 'toast-top-right',
                    easing: 'ease-in-out',
                    easeTime: 300,
                });
        }
    }

    showHighAlert(message: string, title: string = 'High Alert'): void {
        this.toastr.error(message, title, {
            timeOut: 3000,
            progressBar: true,
            progressAnimation: 'decreasing',
            positionClass: 'toast-top-right',
            easing: 'ease-in-out',
            easeTime: 300,
        });
    }

    showMediumAlert(message: string, title: string = 'Medium Alert'): void {
        this.toastr.info(message, title, {
            timeOut: 3000,
            progressBar: true,
            progressAnimation: 'increasing',
            positionClass: 'toast-top-right',
            easing: 'ease-in-out',
            easeTime: 300,
        });
    }

    showLowAlert(message: string, title: string = 'Low Alert'): void {
        this.toastr.warning(message, title, {
            timeOut: 3000,
            progressBar: true,
            progressAnimation: 'increasing',
            positionClass: 'toast-top-right',
            easing: 'ease-in-out',
            easeTime: 300,
        });
    }

}
