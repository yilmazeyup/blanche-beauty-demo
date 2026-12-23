"""App Store Connect API for Blanche (Anka Enterprises' account, team XJ4335QPQP), with the team's API key that lives in
the login Keychain (-a manaliza-pro: manaliza-asc-api-key as base64 .p8, manaliza-asc-api-key-id, manaliza-asc-issuer-id).
Nothing secret is printed or written outside a temporary folder.

  python3 -I asc.py GET /v1/apps?filter[bundleId]=nl.myblanche.app
  python3 -I asc.py POST /v1/bundleIds '{"data": {...}}'
  python3 -I asc.py PATCH /v1/appInfoLocalizations/<id> '{"data": {...}}'
  python3 -I asc.py upload <reservation json> <file>     (asset upload operations)

As a module: asc.call(method, path, body=None) returns the parsed JSON (or {} for 204).
"""
import base64, json, os, subprocess, sys, tempfile, time, urllib.error, urllib.request

ACCOUNT = 'manaliza-pro'


def kc(name):
    return subprocess.run(['security', 'find-generic-password', '-a', ACCOUNT, '-s', name, '-w'],
                          capture_output=True, text=True, check=True).stdout.strip()


def b64u(b):
    return base64.urlsafe_b64encode(b).rstrip(b'=').decode()


_token = None


def token():
    global _token
    if _token and _token[1] > time.time() + 60:
        return _token[0]
    kid, iss = kc('manaliza-asc-api-key-id'), kc('manaliza-asc-issuer-id')
    with tempfile.TemporaryDirectory() as d:
        os.chmod(d, 0o700)
        p8 = os.path.join(d, 'key.p8')
        with open(p8, 'wb') as f:
            f.write(base64.b64decode(kc('manaliza-asc-api-key')))
        now = int(time.time())
        h = b64u(json.dumps({'alg': 'ES256', 'kid': kid, 'typ': 'JWT'}).encode())
        p = b64u(json.dumps({'iss': iss, 'iat': now, 'exp': now + 1100, 'aud': 'appstoreconnect-v1'}).encode())
        der = subprocess.run(['openssl', 'dgst', '-sha256', '-sign', p8, '-binary'], input=f'{h}.{p}'.encode(),
                             capture_output=True, check=True).stdout
    i = 2 if der[1] < 0x80 else 2 + (der[1] & 0x7F)

    def part(i):
        n = der[i + 1]
        return der[i + 2:i + 2 + n].lstrip(b'\0').rjust(32, b'\0'), i + 2 + n

    r, i = part(i)
    s, _ = part(i)
    _token = (f'{h}.{p}.{b64u(r + s)}', now + 1100)
    return _token[0]


def call(method, path, body=None):
    url = path if path.startswith('http') else 'https://api.appstoreconnect.apple.com' + path
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method,
                                 headers={'Authorization': 'Bearer ' + token(), 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            raw = r.read()
            return json.loads(raw) if raw else {}
    except urllib.error.HTTPError as e:
        raise SystemExit(f'{method} {path}: HTTP {e.code}\n{e.read().decode()[:2000]}')


def upload(operations, file):
    """Uploads a file to App Store Connect's asset storage, part by part as the reservation says."""
    with open(file, 'rb') as f:
        blob = f.read()
    for op in operations:
        part = blob[op['offset']:op['offset'] + op['length']]
        req = urllib.request.Request(op['url'], data=part, method=op['method'],
                                     headers={h['name']: h['value'] for h in op.get('requestHeaders', [])})
        urllib.request.urlopen(req, timeout=300).read()


if __name__ == '__main__':
    method, path = sys.argv[1], sys.argv[2]
    if method == 'upload':
        upload(json.loads(path), sys.argv[3])
        print('uploaded')
    else:
        print(json.dumps(call(method, path, json.loads(sys.argv[3]) if len(sys.argv) > 3 else None), indent=1))
