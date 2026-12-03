import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { NominatimGeocoder } from '../server/modules/places/geocoder/nominatimGeocoder.ts';
import { Browser, signedInBrowser, startServer, type TestServer } from './helpers.ts';

test('Nominatim rows become named places, with near-identical duplicates merged', () => {
  const places = new NominatimGeocoder().parse([
    { name: '공릉역', display_name: '공릉역, Dongil-ro 192-gil, Gongneung 1(il)-dong, Nowon-gu, Seoul, South Korea', lat: '37.62560', lon: '127.07300' },
    { name: '공릉역', display_name: '공릉역, Dongil-ro 192-gil, Gongneung 1(il)-dong, Nowon-gu, Seoul, South Korea', lat: '37.62555', lon: '127.07295' },
    { display_name: 'Myeongdong, Jung-gu, Seoul, South Korea', lat: '37.5608', lon: '126.9863' },
    { name: 'broken', display_name: 'no coordinates' },
  ]);
  assert.deepEqual(
    places.map((place) => place.name),
    ['공릉역', 'Myeongdong'],
  );
  assert.equal(places[0]?.detail, 'Dongil-ro 192-gil, Gongneung 1(il)-dong, Nowon-gu, Seoul');
  assert.equal(places[1]?.lat, 37.5608);
});

test('a reverse lookup becomes a short label: the place name, or the road and area', () => {
  const geocoder = new NominatimGeocoder();
  const at = { lat: 37.6256, lng: 127.073 };
  const named = geocoder.parseReverse(
    { name: '공릉', display_name: '공릉, Dongil-ro 192-gil, Nowon-gu', address: { road: 'Dongil-ro 192-gil', suburb: 'Gongneung 1(il)-dong' } },
    at,
  );
  const unnamed = geocoder.parseReverse(
    { name: '', display_name: '향학로, Gongneung-dong', address: { road: '향학로', quarter: 'Gongneung-dong', suburb: 'Gongneung 2(i)-dong' } },
    at,
  );
  assert.equal(named?.name, '공릉, Dongil-ro 192-gil');
  assert.equal(unnamed?.name, '향학로, Gongneung-dong');
  assert.equal(geocoder.parseReverse({ error: 'Unable to geocode' }, at), null);
});

let server: TestServer;
before(async () => {
  server = await startServer();
});
after(() => server.close());

test('place search requires a session and validates the query', async () => {
  assert.equal((await new Browser(server.baseUrl).get('/places/search?q=gongneung')).status, 401);
  const browser = await signedInBrowser(server.baseUrl, 'places@test.com');
  assert.equal((await browser.get('/places/search?q=a')).status, 400);
  assert.equal((await browser.get('/places/search?q=gongneung&lat=37.6')).status, 400);
  assert.equal((await browser.get('/places/reverse?lat=999&lng=127')).status, 400);
  assert.equal((await new Browser(server.baseUrl).get('/places/reverse?lat=37.6&lng=127')).status, 401);
});
