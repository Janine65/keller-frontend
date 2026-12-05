import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { AuthService } from '@services/auth.service';
import { BackendService } from '@services/backend.service';
import { MessageService } from 'primeng/api';
import { DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog';
import { FileUpload } from 'primeng/fileupload';
import { ThingEditComponent } from './thing-edit.component';

describe('ThingEditComponent photo selection', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ThingEditComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        MessageService,
        { provide: AuthService, useValue: {} },
        { provide: BackendService, useValue: {} },
        { provide: DynamicDialogConfig, useValue: {} },
        { provide: DynamicDialogRef, useValue: {} },
      ],
    }).compileComponents();
  });

  it('reads selected photos locally and allows choosing another photo', async () => {
    const fixture = TestBed.createComponent(ThingEditComponent);
    fixture.componentInstance.thing.thing_type = 'food';
    fixture.detectChanges();
    const upload = fixture.debugElement.query(By.directive(FileUpload)).componentInstance as FileUpload;
    expect(upload.customUpload()).toBe(true);
    expect(upload.auto()).toBe(true);

    const createObjectURL = Object.getOwnPropertyDescriptor(URL, 'createObjectURL');
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: jest.fn(() => 'blob:photo') });
    const readAsDataURL = FileReader.prototype.readAsDataURL;
    const readSpy = jest.spyOn(FileReader.prototype, 'readAsDataURL');
    try {
      for (const content of ['first', 'second']) {
        const file = new File([content], 'photo.png', { type: 'image/png' });
        const input = document.createElement('input');
        Object.defineProperty(input, 'files', { value: [file] });
        const event = new Event('change');
        Object.defineProperty(event, 'target', { value: input });
        const finished = new Promise<void>((resolve) => {
          readSpy.mockImplementationOnce(function (this: FileReader, blob: Blob) {
            this.addEventListener('loadend', () => resolve(), { once: true });
            readAsDataURL.call(this, blob);
          });
          upload.onFileSelect(event);
        });
        await finished;
        expect(fixture.componentInstance.food.photo).toBe(`data:image/png;base64,${btoa(content)}`);
        expect(upload.files).toHaveLength(0);
      }

      TestBed.inject(HttpTestingController).expectNone(() => true);
    } finally {
      readSpy.mockRestore();
      if (createObjectURL) {
        Object.defineProperty(URL, 'createObjectURL', createObjectURL);
      } else {
        Reflect.deleteProperty(URL, 'createObjectURL');
      }
    }
  });
});
