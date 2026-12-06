import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { CookieService } from 'ngx-cookie-service';
import { Subject } from 'rxjs';
import { AuthService } from './auth.service';
import { BackendService } from './backend.service';

describe('AuthService refresh', () => {
  const refresh = new Subject<unknown>();
  const router = { navigate: jest.fn().mockResolvedValue(true) };
  const cookies = { set: jest.fn(), delete: jest.fn() };

  beforeEach(() => {
    localStorage.setItem('login', JSON.stringify({ id: 1, token: 'old-token' }));
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        { provide: Router, useValue: router },
        { provide: CookieService, useValue: cookies },
        { provide: BackendService, useValue: { doRefreshToken: () => refresh } },
      ],
    });
  });

  afterEach(() => {
    localStorage.clear();
    jest.clearAllMocks();
  });

  it('clears an expired session and redirects to login', () => {
    const auth = TestBed.inject(AuthService);
    refresh.error(new HttpErrorResponse({ status: 401 }));

    expect(auth.isLogged()).toBe(false);
    expect(localStorage.getItem('login')).toBeNull();
    expect(router.navigate).toHaveBeenCalledWith(['/user/login']);
  });
});
