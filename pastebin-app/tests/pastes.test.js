const request = require('supertest');
const fs = require('fs');
const path = require('path');

function makeDbPath(testName) {
  return path.join(__dirname, `${testName}.sqlite`);
}

describe('pastes API', () => {
  let app;
  afterEach(() => {
    // remove test DB files
    const files = fs.readdirSync(__dirname).filter(f => f.endsWith('.sqlite'));
    for (const f of files) fs.unlinkSync(path.join(__dirname, f));
  });

  test('create and fetch paste', async () => {
    process.env.PASTE_DB_PATH = makeDbPath('create_and_fetch');
    app = require('../src/index');

    const res = await request(app)
      .post('/pastes')
      .send({ content: 'hello world' })
      .expect(201);

    const id = res.body.id;
    const get = await request(app).get(`/pastes/${id}`).expect(200);
    expect(get.body.content).toBe('hello world');
  });

  test('expires after max views', async () => {
    process.env.PASTE_DB_PATH = makeDbPath('views');
    app = require('../src/index');

    const res = await request(app)
      .post('/pastes')
      .send({ content: 'one view', max_views: 1 })
      .expect(201);
    const id = res.body.id;
    await request(app).get(`/pastes/${id}`).expect(200);
    await request(app).get(`/pastes/${id}`).expect(404);
  });

  test('expires after time', async () => {
    process.env.PASTE_DB_PATH = makeDbPath('time');
    app = require('../src/index');

    const res = await request(app)
      .post('/pastes')
      .send({ content: 'short lived', expire_seconds: 1 })
      .expect(201);
    const id = res.body.id;
    await request(app).get(`/pastes/${id}`).expect(200);
    // wait >1s
    await new Promise(r => setTimeout(r, 1100));
    await request(app).get(`/pastes/${id}`).expect(404);
  });
});
