import { HttpHeaders, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AIService } from './AI.service';
import { EnvService } from './EnvService';

describe('AIService', () => {
  it('sends the existing schema when requesting form changes', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: EnvService, useValue: {
          siteUrl: 'https://example.test',
          getJwtToken: () => new HttpHeaders().set('Authorization', 'Bearer test')
        } }
      ]
    });
    const service = TestBed.inject(AIService);
    const http = TestBed.inject(HttpTestingController);
    const schema = { title: 'Request', fields: [] };
    const result = service.generateForm('Add an email field', schema);

    const request = http.expectOne('https://example.test/api/AI/generate-form');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ description: 'Add an email field', existingSchema: schema });
    expect(request.request.headers.get('Authorization')).toBe('Bearer test');
    request.flush(schema);

    expect(await result).toEqual(schema);
    http.verify();
  });
});