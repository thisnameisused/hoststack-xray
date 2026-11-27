// HostStack buildpack deploy: Node.js runtime, no framework.
// Downloads xray-core at start (into /tmp), writes its config from env vars,
// and runs VLESS+WS on the platform-assigned $PORT (default 3000).
// Env: UUID (required, set as Secret in the HostStack dashboard),
// WS_PATH (default /ws), PORT (injected by HostStack).
const fs = require('fs');
const path = require('path');
const https = require('https');
const { spawn } = require('child_process');
const AdmZip = require('adm-zip');

const PORT = process.env.PORT || '3000';
const UUID = process.env.UUID;
const WS_PATH = process.env.WS_PATH || '/ws';
if (!UUID) {
  console.error('UUID env is required');
  process.exit(1);
}

const DIR = '/tmp/xray';
const BIN = path.join(DIR, 'xray');
const ZIP = '/tmp/xray.zip';
const URL = 'https://github.com/XTLS/Xray-core/releases/latest/download/Xray-linux-64.zip';

function download(url, dest) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest);
    https.get(url, { headers: { 'User-Agent': 'hoststack-xray' } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.destroy();
        return download(res.headers.location, dest).then(resolve, reject);
      }
      if (res.statusCode !== 200) {
        return reject(new Error('download failed, HTTP ' + res.statusCode));
      }
      res.pipe(file);
      file.on('finish', () => file.close(resolve));
    }).on('error', reject);
  });
}

async function main() {
  fs.mkdirSync(DIR, { recursive: true });
  if (!fs.existsSync(BIN)) {
    console.log('Downloading xray-core...');
    await download(URL, ZIP);
    new AdmZip(ZIP).extractEntryTo('xray', DIR, false, true);
    fs.chmodSync(BIN, 0o755);
    fs.unlinkSync(ZIP);
  }
  const config = {
    log: { loglevel: 'warning' },
    inbounds: [
      {
        port: Number(PORT),
        listen: '0.0.0.0',
        protocol: 'vless',
        settings: { clients: [{ id: UUID, flow: '' }], decryption: 'none' },
        streamSettings: { network: 'ws', wsSettings: { path: WS_PATH } },
      },
    ],
    outbounds: [{ protocol: 'freedom', tag: 'direct' }],
  };
  fs.writeFileSync(path.join(DIR, 'config.json'), JSON.stringify(config));
  console.log('Starting xray on port ' + PORT + ' path ' + WS_PATH);
  const child = spawn(BIN, ['run', '-c', path.join(DIR, 'config.json')], {
    stdio: 'inherit',
  });
  child.on('exit', (code) => process.exit(code === null ? 1 : code));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
