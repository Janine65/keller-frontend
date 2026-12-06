import { HttpErrorResponse, HttpRequest } from '@angular/common/http';
import { throwError } from 'rxjs';
import { ErrorInterceptor } from './error.interceptor';

describe('ErrorInterceptor', () => {
  it('preserves the HTTP status and backend message for callers', () => {
    const error = new HttpErrorResponse({ status: 401, error: { message: 'Session expired' } });
    const log = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const interceptor = new ErrorInterceptor();
    let received: unknown;
    interceptor.intercept(new HttpRequest('GET', '/test'), {
      handle: () => throwError(() => error),
    }).subscribe({ error: value => { received = value; } });
    expect(received).toBe(error);
    log.mockRestore();
  });
});
