import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { NEVER, of } from 'rxjs';
import { AuthService } from '@services/auth.service';
import { BackendService } from '@services/backend.service';
import { User } from '@models/user';
import { UserLoginComponent } from './user-login.component';

describe('UserLoginComponent', () => {
  const backend = {
    turnstileKey: jest.fn().mockReturnValue(NEVER),
    doLogin: jest.fn(),
    verifyLogin: jest.fn(),
  };
  const auth = { login: jest.fn().mockResolvedValue(undefined) };
  const router = { navigate: jest.fn().mockResolvedValue(true) };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UserLoginComponent],
      providers: [
        MessageService,
        { provide: BackendService, useValue: backend },
        { provide: AuthService, useValue: auth },
        { provide: Router, useValue: router },
      ],
    }).compileComponents();
  });

  afterEach(() => jest.clearAllMocks());

  it('requires Turnstile and shows backup codes before completing enrolment', async () => {
    const fixture = TestBed.createComponent(UserLoginComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.loginForm.patchValue({ login: 'alice', password: 'password' });
    component.onLogin();
    expect(backend.doLogin).not.toHaveBeenCalled();

    backend.doLogin.mockReturnValue(of({ stage: 'email', challenge: 'challenge' }));
    component.token = 'token';
    component.onLogin();
    expect(component.stage).toBe('email');
    expect(backend.doLogin).toHaveBeenCalledWith('alice', 'password', 'token');

    backend.verifyLogin.mockReturnValueOnce(of({
      stage: 'setup', challenge: 'challenge', secret: 'SECRET',
      uri: 'otpauth://totp/Keller:alice?secret=JBSWY3DPEHPK3PXP&issuer=Keller',
    }));
    component.loginForm.patchValue({ code: '12345678' });
    component.onLogin();
    expect(component.stage).toBe('setup');
    expect(component.secret).toBe('SECRET');
    fixture.detectChanges();
    const image: HTMLImageElement = fixture.nativeElement.querySelector('.mfa-qr');
    expect(image.getAttribute('src')).toMatch(/^data:image\/gif;base64,/);
    expect(component.qrCodeError).toBe('');

    backend.verifyLogin.mockReturnValueOnce(of({
      data: new User(), cookie: 'Authorization=token; HttpOnly; Max-Age=3600;', backup_codes: ['backup'],
    }));
    component.loginForm.patchValue({ code: '123456' });
    component.onLogin();
    expect(component.stage).toBe('backup');
    expect(auth.login).not.toHaveBeenCalled();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.mfa-qr')).toBeNull();
    expect(component.qrCodeUrl).toBe('');
    await component.finish();
    expect(auth.login).toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith(['/']);
  });

  it('keeps manual enrolment available and reports a missing QR URI', () => {
    const fixture = TestBed.createComponent(UserLoginComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    backend.verifyLogin.mockReturnValueOnce(of({ stage: 'setup', challenge: 'challenge', secret: 'SECRET' }));
    component.stage = 'email';
    component.loginForm.patchValue({ code: '12345678' });
    component.onLogin();
    fixture.detectChanges();
    expect(component.secret).toBe('SECRET');
    expect(fixture.nativeElement.querySelector('.mfa-qr')).toBeNull();
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain('QR-Code konnte nicht erstellt werden');
    expect(component.loading).toBe(false);
    component.onReset();
    expect(component.qrCodeError).toBe('');
    expect(component.secret).toBe('');
  });
});
