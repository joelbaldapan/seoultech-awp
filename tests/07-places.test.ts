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
});
