import { Component, OnInit, inject, ChangeDetectionStrategy } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { UserRegisterComponent } from '@components/user-register/user-register.component';
import { User } from '@models/user';
import { BackendService } from '@services/backend.service';
import { AuthService } from '@services/auth.service';
import { ConfirmationService, MessageService } from 'primeng/api';
import { DialogService } from 'primeng/dynamicdialog';
import { Bind } from 'primeng/bind';
import { TableModule } from 'primeng/table';
import { ButtonDirective, ButtonIcon, ButtonLabel } from 'primeng/button';
import { Ripple } from 'primeng/ripple';
import { StringDatePipe } from '../../shared/string-date.pipe';

@Component({
    selector: 'keller-frontend-user-list',
    templateUrl: './user-list.component.html',
    styleUrls: ['./user-list.component.css'],
    providers: [DialogService],
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [Bind, TableModule, ButtonDirective, ButtonIcon, ButtonLabel, Ripple, StringDatePipe]
})
export class UserListComponent implements OnInit {
  private backendService = inject(BackendService);
  private dialogService = inject(DialogService);
  private authService = inject(AuthService);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);


  lUsers : User[] = [];
  selUser: User | undefined;
  pendingUserIds = new Set<number>();

  isLoading = true;

  inEditMode = false;

  ngOnInit(): void {
      this.backendService.getUsers().subscribe({
        next: (list) => {
          this.lUsers = list.data as User[];
          this.lUsers.forEach(user => {
            if (user.userid && user.userid > 0) {
              user.user = this.lUsers.find(u => u.id == user.userid)?.name;
            }
          })
          this.isLoading = false;
        }
      })
  }

  isCurrentUser(user: User): boolean {
    return user.id === this.authService.userValue.id;
  }

  changeStatus(user: User, event: Event): void {
    if (user.id === undefined || this.pendingUserIds.has(user.id) || this.isCurrentUser(user)) return;
    const userId = user.id;
    const isActive = !user.is_active;
    this.confirmationService.confirm({
      target: event.currentTarget as EventTarget,
      message: isActive ? 'Benutzer wieder aktivieren?' : 'Benutzer deaktivieren?',
      icon: 'pi pi-question',
      accept: () => {
        this.pendingUserIds.add(userId);
        this.backendService.updateUserStatus(userId, isActive).subscribe({
          next: result => {
            user.is_active = result.data.is_active;
            this.pendingUserIds.delete(userId);
          },
          error: (error: unknown) => {
            this.pendingUserIds.delete(userId);
            const detail = error instanceof HttpErrorResponse && typeof error.error?.message === 'string'
              ? error.error.message : 'Der Benutzerstatus konnte nicht geändert werden.';
            this.messageService.add({
              key: 'error', severity: 'error', summary: 'Benutzer', detail,
            });
          },
        });
      },
    });
  }

  doRegister() {
    // TODO
    const ref = this.dialogService.open(UserRegisterComponent, {
      data:  undefined,
      header: 'Register a new User',
      width: '50%',
      height: '70%',
      contentStyle: { overflow: 'auto' },
      baseZIndex: 10000,
      maximizable: false,
      closable: true,
      resizable: true,
      modal: true,
      closeOnEscape: true,
      draggable: true
    })

    ref?.onClose.subscribe({
      next: (userRet) => {
        if (userRet) {
          this.lUsers.push(userRet as User)
        }
      }
    })
  }
}
