import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ConfirmationService, MessageService } from 'primeng/api';
import { of, throwError } from 'rxjs';
import { AuthService } from '@services/auth.service';
import { BackendService } from '@services/backend.service';
import { User } from '@models/user';
import { UserListComponent } from './user-list.component';

describe('UserListComponent', () => {
  const currentUser = Object.assign(new User(), { id: 1, name: 'Alice' });
  let otherUser: User;
  const backend = { getUsers: jest.fn(), updateUserStatus: jest.fn() };
  const confirmation = { confirm: jest.fn() };
  const messages = { add: jest.fn() };

  beforeEach(async () => {
    otherUser = Object.assign(new User(), { id: 2, name: 'Bob' });
    backend.getUsers.mockReturnValue(of({ data: [currentUser, otherUser] }));
    await TestBed.configureTestingModule({
      imports: [UserListComponent],
      providers: [
        DatePipe,
        { provide: BackendService, useValue: backend },
        { provide: AuthService, useValue: { userValue: currentUser } },
        { provide: ConfirmationService, useValue: confirmation },
        { provide: MessageService, useValue: messages },
      ],
    }).compileComponents();
  });

  afterEach(() => jest.clearAllMocks());

  it('protects the current user and toggles another user after confirmation', () => {
    const fixture = TestBed.createComponent(UserListComponent);
    fixture.detectChanges();
    const buttons: NodeListOf<HTMLButtonElement> = fixture.nativeElement.querySelectorAll('tbody button');
    expect(buttons[0].disabled).toBe(true);
    buttons[0].click();
    expect(confirmation.confirm).not.toHaveBeenCalled();

    backend.updateUserStatus.mockReturnValue(of({ data: { id: 2, is_active: false } }));
    buttons[1].click();
    expect(backend.updateUserStatus).not.toHaveBeenCalled();
    confirmation.confirm.mock.calls[0][0].accept();
    expect(backend.updateUserStatus).toHaveBeenCalledWith(2, false);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Deaktiviert');

    backend.updateUserStatus.mockReturnValue(of({ data: { id: 2, is_active: true } }));
    buttons[1].click();
    confirmation.confirm.mock.calls[1][0].accept();
    expect(backend.updateUserStatus).toHaveBeenLastCalledWith(2, true);
    expect(otherUser.is_active).toBe(true);
  });

  it('shows errors and leaves the user status unchanged', () => {
    const fixture = TestBed.createComponent(UserListComponent);
    fixture.detectChanges();
    backend.updateUserStatus.mockReturnValue(throwError(() => new HttpErrorResponse({
      status: 403, error: { message: 'Nicht möglich' },
    })));
    const button: HTMLButtonElement = fixture.nativeElement.querySelectorAll('tbody button')[1];
    button.click();
    confirmation.confirm.mock.calls[0][0].accept();
    expect(otherUser.is_active).toBe(true);
    expect(messages.add).toHaveBeenCalledWith(expect.objectContaining({ detail: 'Nicht möglich', severity: 'error' }));
  });
});
