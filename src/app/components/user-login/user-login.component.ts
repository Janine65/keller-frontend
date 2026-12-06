import { AfterViewInit, Component, ElementRef, OnDestroy, OnInit, ViewChild, inject, ChangeDetectionStrategy } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormControl, FormGroup, Validators, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { BackendService, LoginChallenge, LoginSuccess } from '@services/backend.service';
import { MessageService } from 'primeng/api';
import { AuthService } from '@services/auth.service';
import { Router } from '@angular/router';
import { Bind } from 'primeng/bind';
import { InputText } from 'primeng/inputtext';
import { Password } from 'primeng/password';
import { ButtonDirective } from 'primeng/button';
import { Ripple } from 'primeng/ripple';
import qrcode from 'qrcode-generator';

interface TurnstileApi {
  render(element: HTMLElement, options: {
    sitekey: string;
    action: string;
    callback: (token: string) => void;
    'expired-callback': () => void;
    'error-callback': () => void;
  }): string;
  reset(id: string): void;
  remove(id: string): void;
}

declare global {
  interface Window { turnstile?: TurnstileApi; }
}

@Component({
  selector: 'keller-frontend-user-login',
  templateUrl: './user-login.component.html',
  styleUrls: ['./user-login.component.css'],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [FormsModule, ReactiveFormsModule, Bind, InputText, Password, ButtonDirective, Ripple],
})
export class UserLoginComponent implements OnInit, AfterViewInit, OnDestroy {
  private backendService = inject(BackendService);
  private messageService = inject(MessageService);
  private authService = inject(AuthService);
  private router = inject(Router);

  @ViewChild('turnstileWidget') private widgetElement!: ElementRef<HTMLElement>;
  private widgetId?: string;
  private destroyed = false;
  private challenge = '';
  private pendingLogin?: LoginSuccess;
  stage: 'credentials' | 'email' | 'setup' | 'totp' | 'backup' = 'credentials';
  token = '';
  turnstileError = '';
  secret = '';
  qrCodeUrl = '';
  qrCodeError = '';
  backupCodes: string[] = [];
  loading = false;
  loginForm: FormGroup = new FormGroup({});

  ngOnInit(): void {
    this.loginForm = new FormGroup({
      login: new FormControl('', Validators.required),
      password: new FormControl('', Validators.required),
      code: new FormControl(''),
    });
  }

  ngAfterViewInit(): void {
    this.backendService.turnstileKey().subscribe({
      next: ({ site_key }) => {
        const render = () => {
          if (this.destroyed) return;
          if (!window.turnstile) {
            this.turnstileError = 'Sicherheitsprüfung nicht verfügbar. Bitte Seite neu laden.';
            return;
          }
          this.widgetId = window.turnstile.render(this.widgetElement.nativeElement, {
            sitekey: site_key,
            action: 'login',
            callback: token => { this.token = token; },
            'expired-callback': () => { this.token = ''; },
            'error-callback': () => {
              this.token = '';
              this.turnstileError = 'Sicherheitsprüfung nicht verfügbar. Bitte Seite neu laden.';
            },
          });
        };
        if (window.turnstile) {
          render();
        } else {
          const script = document.createElement('script');
          script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
          script.async = true;
          script.onload = render;
          script.onerror = () => { this.turnstileError = 'Sicherheitsprüfung nicht verfügbar. Bitte Seite neu laden.'; };
          document.head.appendChild(script);
        }
      },
      error: () => { this.turnstileError = 'Sicherheitsprüfung nicht verfügbar. Bitte später erneut versuchen.'; },
    });
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    if (this.widgetId) window.turnstile?.remove(this.widgetId);
  }

  onLogin(): void {
    if (this.loading) return;
    if (this.stage === 'credentials') {
      if (this.loginForm.get('login')?.invalid || this.loginForm.get('password')?.invalid || !this.token) return;
      this.loading = true;
      this.backendService.doLogin(this.loginForm.get('login')?.value, this.loginForm.get('password')?.value, this.token)
        .subscribe({
          next: result => {
            this.loginForm.get('password')?.setValue('');
            this.resetTurnstile();
            void this.handleResult(result);
          },
          error: error => {
            this.resetTurnstile();
            this.showError(error);
          },
        });
      return;
    }
    if (this.stage === 'backup') return;
    const code = String(this.loginForm.get('code')?.value ?? '').trim();
    if (!code) return;
    this.loading = true;
    this.backendService.verifyLogin(this.challenge, code).subscribe({
      next: result => {
        this.loginForm.get('code')?.setValue('');
        void this.handleResult(result);
      },
      error: error => this.showError(error),
    });
  }

  private async handleResult(result: LoginChallenge | LoginSuccess): Promise<void> {
    this.qrCodeUrl = '';
    this.qrCodeError = '';
    if ('stage' in result) {
      this.challenge = result.challenge;
      this.stage = result.stage;
      this.secret = result.secret ?? '';
      if (result.stage === 'setup') {
        try {
          if (!result.uri) throw new Error('Missing authenticator URI');
          const qr = qrcode(0, 'M');
          qr.addData(result.uri);
          qr.make();
          this.qrCodeUrl = qr.createDataURL(4);
        } catch {
          this.qrCodeError = 'QR-Code konnte nicht erstellt werden. Bitte den Schlüssel manuell eingeben.';
        }
      }
    } else if (result.backup_codes?.length) {
      this.pendingLogin = result;
      this.backupCodes = result.backup_codes;
      this.secret = '';
      this.stage = 'backup';
    } else {
      await this.finish(result);
    }
    this.loading = false;
  }

  async finish(result = this.pendingLogin): Promise<void> {
    if (!result) return;
    result.data.token = result.cookie.replace('Authorization=', '');
    await this.authService.login(result.data);
    this.pendingLogin = undefined;
    this.backupCodes = [];
    this.secret = '';
    this.qrCodeUrl = '';
    this.qrCodeError = '';
    await this.router.navigate(['/']);
  }

  onReset(): void {
    this.challenge = '';
    this.secret = '';
    this.qrCodeUrl = '';
    this.qrCodeError = '';
    this.loginForm.reset({ login: '', password: '', code: '' });
    this.stage = 'credentials';
    this.resetTurnstile();
  }

  private resetTurnstile(): void {
    this.token = '';
    if (this.widgetId) window.turnstile?.reset(this.widgetId);
  }

  private showError(error: unknown): void {
    this.loading = false;
    const detail = error instanceof HttpErrorResponse && typeof error.error?.message === 'string'
      ? error.error.message : 'Die Anmeldung ist fehlgeschlagen. Bitte später erneut versuchen.';
    this.messageService.add({ key: 'error', severity: 'error', summary: 'Anmeldung', detail });
  }
}
