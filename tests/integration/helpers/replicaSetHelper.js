const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { MongoClient } = require('mongodb');

const findMongodBinary = () => {
  const candidates = [
    process.env.MONGOD_PATH,
    'C:\\Program Files\\MongoDB\\Server\\8.2\\bin\\mongod.exe',
    'C:\\Program Files\\MongoDB\\Server\\8.0\\bin\\mongod.exe',
    'C:\\Program Files\\MongoDB\\Server\\7.0\\bin\\mongod.exe',
    'mongod',
  ].filter(Boolean);

  for (const bin of candidates) {
    if (bin === 'mongod' || fs.existsSync(bin)) {
      return bin;
    }
  }
  throw new Error('Could not locate mongod binary for replica set integration tests.');
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const startTempReplicaSet = async (port = 27029) => {
  if (process.env.TEST_MONGODB_URI) {
    return {
      uri: process.env.TEST_MONGODB_URI,
      stop: async () => {},
    };
  }

  const dbPath = fs.mkdtempSync(path.join(os.tmpdir(), 'nsr-poultry-rs-'));
  const mongodBin = findMongodBinary();
  const rsName = 'testRs';

  const child = spawn(
    mongodBin,
    [
      '--replSet',
      rsName,
      '--port',
      String(port),
      '--dbpath',
      dbPath,
      '--bind_ip',
      '127.0.0.1',
      '--noauth',
    ],
    {
      stdio: 'ignore',
      windowsHide: true,
    }
  );

  let earlyExitErr = null;
  child.on('exit', (code) => {
    if (code !== null && code !== 0) {
      earlyExitErr = new Error(`Temporary mongod exited unexpectedly with code ${code}`);
    }
  });

  const directUri = `mongodb://127.0.0.1:${port}/nsr_poultry_test?directConnection=true`;
  let client;
  const deadline = Date.now() + 25000;

  while (Date.now() < deadline) {
    if (earlyExitErr) throw earlyExitErr;
    try {
      client = new MongoClient(directUri, { serverSelectionTimeoutMS: 1000 });
      await client.connect();
      break;
    } catch {
      if (client) await client.close().catch(() => {});
      client = null;
      await sleep(400);
    }
  }

  if (!client) {
    child.kill('SIGTERM');
    throw new Error('Timed out waiting for temporary mongod to start');
  }

  try {
    const admin = client.db('admin');
    try {
      await admin.command({
        replSetInitiate: {
          _id: rsName,
          members: [{ _id: 0, host: `127.0.0.1:${port}` }],
        },
      });
    } catch (initErr) {
      if (!String(initErr.message).includes('already initialized')) {
        throw initErr;
      }
    }

    const primaryDeadline = Date.now() + 20000;
    while (Date.now() < primaryDeadline) {
      const hello = await admin.command({ hello: 1 });
      if (hello.isWritablePrimary && hello.setName === rsName) {
        break;
      }
      await sleep(300);
    }
  } finally {
    await client.close();
  }

  const uri = `mongodb://127.0.0.1:${port}/nsr_poultry_test?replicaSet=${rsName}&directConnection=true`;

  const stop = async () => {
    if (!child.killed) {
      child.kill('SIGTERM');
      await sleep(600);
      if (!child.killed) child.kill('SIGKILL');
    }
    fs.rmSync(dbPath, { recursive: true, force: true });
  };

  return { uri, stop };
};

module.exports = { startTempReplicaSet };
