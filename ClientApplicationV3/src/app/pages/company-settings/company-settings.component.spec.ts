import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { HttpClient, HttpErrorResponse, HttpHeaders, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { CompanySettingsService, CompanyUpdate } from '../../services/company-settings.service';
import { CompanyInfoComponent } from '../../layouts/components/company-info.component';
import { SocialLinksComponent } from '../../layouts/components/social-links.component';
import { LoginComponent } from '../login/login.component';
import { RegisterComponent } from '../register/register.component';
import { ToastrNotificationService } from '../../services/ToastrNotification.service';
import { UserProfileStateService } from '../../services/UserProfileState.service';
import { EnvService } from '../../services/EnvService';
import { CompanySettingsComponent } from './company-settings.component';

describe('CompanySettingsComponent', () => {
  const showSuccess = vi.fn();
  beforeEach(() => {
    showSuccess.mockClear();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: ToastrNotificationService, useValue: { showSuccess } }]
    });
  });
  const settings = {
    firstName: 'Owner', lastName: 'Example', email: 'owner@example.test',
    mobile: '', organizationName: 'Example', officeAddress: '', officeContact: '',
    supportMail: '', supportContact: '', sessionTimeInMinute: 30, hasLogo: false
  };

  it('renders the form after an asynchronous settings response', async () => {
    const response = new Subject<typeof settings>();
    await TestBed.configureTestingModule({
      imports: [CompanySettingsComponent],
      providers: [{ provide: CompanySettingsService, useValue: { getSettings: () => response } }]
    }).compileComponents();
    const fixture = TestBed.createComponent(CompanySettingsComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Loading company details');

    response.next(settings);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('form')).not.toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('Loading company details');
  });

  describe('CompanySettingsService branding', () => {
    it('keeps the newest branding when requests finish out of order', () => {
      TestBed.configureTestingModule({ providers: [
        provideHttpClient(), provideHttpClientTesting(),
        { provide: EnvService, useValue: { siteUrl: '', getJwtToken: () => new HttpHeaders() } }
      ] });
      const service = TestBed.inject(CompanySettingsService);
      const http = TestBed.inject(HttpTestingController);
      let name: string | undefined;
      service.branding$.subscribe(branding => name = branding?.organizationName);
      service.refreshBranding().subscribe();
      service.refreshBranding().subscribe();
      const requests = http.match('/api/company-settings/branding');
      requests[1].flush({ organizationName: 'New', logoDataUrl: null });
      requests[0].flush({ organizationName: 'Old', logoDataUrl: null });
      expect(name).toBe('New');
      http.verify();
    });
  });

  it('renders an asynchronous loading error', async () => {
    const response = new Subject<typeof settings>();
    await TestBed.configureTestingModule({
      imports: [CompanySettingsComponent],
      providers: [{ provide: CompanySettingsService, useValue: { getSettings: () => response } }]
    }).compileComponents();
    const fixture = TestBed.createComponent(CompanySettingsComponent);
    fixture.detectChanges();
    response.error(new HttpErrorResponse({ status: 403 }));
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Only the company owner');
    expect(fixture.nativeElement.textContent).not.toContain('Loading company details');
  });

  it('displays the previously saved company logo', async () => {
    const branding = new Subject<{ organizationName: string; logoDataUrl: string | null }>();
    await TestBed.configureTestingModule({
      imports: [CompanySettingsComponent],
      providers: [{ provide: CompanySettingsService, useValue: {
        getSettings: () => of({ ...settings, hasLogo: true }), refreshBranding: () => branding
      } }]
    }).compileComponents();
    const fixture = TestBed.createComponent(CompanySettingsComponent);
    fixture.detectChanges();
    branding.next({ organizationName: 'Example', logoDataUrl: 'data:image/png;base64,abc' });
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('img[alt="Company logo preview"]').getAttribute('src'))
      .toBe('data:image/png;base64,abc');
  });

  it('does not replace the updated logo with an older response', async () => {
    const oldBranding = new Subject<{ organizationName: string; logoDataUrl: string | null }>();
    const newBranding = new Subject<{ organizationName: string; logoDataUrl: string | null }>();
    const refreshBranding = vi.fn().mockReturnValueOnce(oldBranding).mockReturnValueOnce(newBranding);
    await TestBed.configureTestingModule({
      imports: [CompanySettingsComponent],
      providers: [{ provide: CompanySettingsService, useValue: {
        getSettings: () => of({ ...settings, hasLogo: true }),
        update: () => of({ ...settings, hasLogo: true }), refreshBranding
      } }]
    }).compileComponents();
    const fixture = TestBed.createComponent(CompanySettingsComponent);
    fixture.detectChanges();
    fixture.componentInstance.save();
    newBranding.next({ organizationName: 'Example', logoDataUrl: 'data:image/png;base64,new' });
    oldBranding.next({ organizationName: 'Example', logoDataUrl: 'data:image/png;base64,old' });
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('img[alt="Company logo preview"]').getAttribute('src'))
      .toBe('data:image/png;base64,new');
  });

  it('renders the save result after an asynchronous response', async () => {
    const response = new Subject<typeof settings>();
    await TestBed.configureTestingModule({
      imports: [CompanySettingsComponent],
      providers: [{ provide: CompanySettingsService, useValue: {
        getSettings: () => of(settings), update: () => response,
        refreshBranding: () => of({ organizationName: 'Example', logoDataUrl: null })
      } }]
    }).compileComponents();
    const fixture = TestBed.createComponent(CompanySettingsComponent);
    fixture.detectChanges();
    fixture.componentInstance.save();
    response.next(settings);
    await fixture.whenStable();
    expect(showSuccess).toHaveBeenCalledWith('Company details updated successfully.');
    expect(fixture.nativeElement.querySelector('button').disabled).toBe(false);
  });

  describe.each([LoginComponent, RegisterComponent])('public company branding', component => {
    it('renders the domain branding after it loads', async () => {
      const branding = new Subject<{ organizationName: string; logoDataUrl: string | null }>();
      vi.stubGlobal('sessionStorage', { getItem: () => null, removeItem: vi.fn() });
      try {
      await TestBed.configureTestingModule({
        imports: [component],
        providers: [
          provideRouter([]),
          { provide: CompanySettingsService, useValue: { getPublicBranding: () => branding } },
          { provide: HttpClient, useValue: { get: () => of({ formCount: 0, recordCount: 0, userCount: 0 }) } },
          { provide: ToastrService, useValue: {} },
          { provide: ToastrNotificationService, useValue: {} },
          { provide: UserProfileStateService, useValue: {} }
        ]
      }).compileComponents();
      const fixture = TestBed.createComponent<LoginComponent | RegisterComponent>(component);
      fixture.detectChanges();
      branding.next({ organizationName: 'Example Company', logoDataUrl: 'data:image/png;base64,abc' });
      await fixture.whenStable();
      expect(fixture.nativeElement.textContent).toContain('Example Company');
      expect(fixture.nativeElement.querySelector('img[alt="Company logo"]').getAttribute('src'))
        .toBe('data:image/png;base64,abc');
      } finally {
        vi.unstubAllGlobals();
      }
    });
  });

  it('shows company support details in the footer', async () => {
    const branding = new Subject<{ organizationName: string; logoDataUrl: string | null; supportMail: string; supportContact: string }>();
    await TestBed.configureTestingModule({
      imports: [SocialLinksComponent],
      providers: [{ provide: CompanySettingsService, useValue: { branding$: branding } }]
    }).compileComponents();
    const fixture = TestBed.createComponent(SocialLinksComponent);
    fixture.detectChanges();
    branding.next({ organizationName: 'Example', logoDataUrl: null, supportMail: 'help@example.test', supportContact: '+1 555 0100' });
    await fixture.whenStable();
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('help@example.test');
    expect(text).toContain('+1 555 0100');
    expect(fixture.nativeElement.querySelector('a[href="tel:+15550100"]')).not.toBeNull();
  });

  it('updates sidebar branding after an asynchronous response', async () => {
    const branding = new Subject<{ organizationName: string; logoDataUrl: string | null }>();
    await TestBed.configureTestingModule({
      imports: [CompanyInfoComponent],
      providers: [{ provide: CompanySettingsService, useValue: {
        branding$: branding, refreshBranding: () => of(null)
      } }]
    }).compileComponents();
    const fixture = TestBed.createComponent(CompanyInfoComponent);
    fixture.detectChanges();
    branding.next({ organizationName: 'Example Company', logoDataUrl: null });
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Example Company');
  });

  it('keeps the owner email out of the update and refreshes branding after saving', async () => {
    const update = vi.fn((_payload: CompanyUpdate) => of(settings));
    const refreshBranding = vi.fn(() => of({ organizationName: 'Example', logoDataUrl: null }));
    await TestBed.configureTestingModule({
      imports: [CompanySettingsComponent],
      providers: [{ provide: CompanySettingsService, useValue: {
        getSettings: () => of(settings), update, refreshBranding
      } }]
    }).compileComponents();
    const component = TestBed.createComponent(CompanySettingsComponent).componentInstance;
    component.ngOnInit();
    component.save();
    expect(component.ownerEmail).toBe(settings.email);
    expect(update).toHaveBeenCalledOnce();
    expect(update.mock.calls[0][0]).not.toHaveProperty('email');
    expect(refreshBranding).toHaveBeenCalledOnce();
    expect(showSuccess).toHaveBeenCalledWith('Company details updated successfully.');
  });

  it('reports owner-only access when loading is forbidden', async () => {
    await TestBed.configureTestingModule({
      imports: [CompanySettingsComponent],
      providers: [{ provide: CompanySettingsService, useValue: {
        getSettings: () => throwError(() => new HttpErrorResponse({ status: 403 }))
      } }]
    }).compileComponents();
    const component = TestBed.createComponent(CompanySettingsComponent).componentInstance;
    component.ngOnInit();
    expect(component.loaded).toBe(false);
    expect(component.error).toContain('company owner');
  });

  it('creates report and navigation sizes from one uploaded logo', async () => {
    const update = vi.fn((_payload: CompanyUpdate) => of(settings));
    await TestBed.configureTestingModule({
      imports: [CompanySettingsComponent],
      providers: [{ provide: CompanySettingsService, useValue: {
        getSettings: () => of(settings), update,
        refreshBranding: () => of({ organizationName: 'Example', logoDataUrl: null })
      } }]
    }).compileComponents();
    const component = TestBed.createComponent(CompanySettingsComponent).componentInstance;
    component.ngOnInit();
    class FakeImage {
      naturalWidth = 400;
      naturalHeight = 200;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_value: string) { queueMicrotask(() => this.onload?.()); }
    }
    vi.stubGlobal('Image', FakeImage);
    vi.stubGlobal('URL', { createObjectURL: () => 'blob:test', revokeObjectURL: vi.fn() });
    const context = Object.create(null) as CanvasRenderingContext2D;
    context.drawImage = vi.fn();
    const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context);
    const toDataUrl = vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL')
      .mockImplementation(function (this: HTMLCanvasElement) { return `data:image/png;base64,${this.width}x${this.height}`; });
    try {
      const input = document.createElement('input');
      Object.defineProperty(input, 'files', { value: [new File(['image'], 'logo.png', { type: 'image/png' })] });
      const event = new Event('change');
      Object.defineProperty(event, 'target', { value: input });
      await component.selectLogo(event);
      component.save();
      expect(update.mock.calls[0][0]).toMatchObject({
        reportLogo: 'data:image/png;base64,512x512',
        navigationLogo: 'data:image/png;base64,64x64'
      });
      expect(context.drawImage).toHaveBeenCalledTimes(2);
    } finally {
      getContext.mockRestore();
      toDataUrl.mockRestore();
      vi.unstubAllGlobals();
    }
  });
});
