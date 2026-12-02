describe('production API origin', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it.each([
    'https://dnya.livegentechnologies.com',
    'https://sart.livegentechnologies.com',
    'https://sneh.livegentechnologies.com',
    'https://sand.livegentechnologies.com',
    'https://shri.livegentechnologies.com',
    'https://vasu.livegentechnologies.com',
    'https://livegentechnologies.com',
    'https://uat.livegentechnologies.com',
    'https://qa.livegentechnologies.com',
    'https://dev.livegentechnologies.com'
  ])('uses the current site origin %s', async origin => {
    vi.stubGlobal('window', { location: { origin } });
    const { environment } = await import('./environment.prod');
    expect(environment.siteUrl).toBe(origin);
  });
});