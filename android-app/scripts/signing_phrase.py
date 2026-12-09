"""Gets the phrase the app's signing key is made from. It is kept as a file in a private *draft* release on GitHub
(drafts are only visible to the repository owner), so every build signs the app the same way and updates install
over the top. The first build makes the phrase. Usage: python3 signing_phrase.py out_file"""
import json, os, secrets, sys, urllib.error, urllib.request
repo, tok = os.environ['GITHUB_REPOSITORY'], os.environ['GH_TOKEN']
api = os.environ.get('GITHUB_API_URL', 'https://api.github.com')
TAG = 'vasek-signing-key'

class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k): return None
def call(method, url, data=None, ctype='application/json', accept='application/vnd.github+json'):
    req = urllib.request.Request(url, data=data, method=method, headers={
        'Authorization': 'Bearer ' + tok, 'Accept': accept, 'Content-Type': ctype, 'X-GitHub-Api-Version': '2022-11-28'})
    try:
        with urllib.request.build_opener(_NoRedirect).open(req) as r: return r.read()
    except urllib.error.HTTPError as e:
        if e.code in (301, 302, 303, 307, 308):  # file downloads redirect to storage, which must not get the token
            with urllib.request.urlopen(e.headers['Location']) as r: return r.read()
        raise

rels, page = [], 1
while True:
    batch = json.loads(call('GET', f'{api}/repos/{repo}/releases?per_page=100&page={page}'))
    rels += batch
    if len(batch) < 100: break
    page += 1
rel = next((r for r in rels if r.get('tag_name') == TAG and r.get('draft')), None)
asset = rel and next((a for a in rel.get('assets', []) if a['name'] == 'phrase.txt'), None)
if asset:
    phrase = call('GET', asset['url'], accept='application/octet-stream').decode().strip()
    print('Using the saved signing phrase')
else:
    phrase = secrets.token_urlsafe(32)
    if not rel:
        rel = json.loads(call('POST', f'{api}/repos/{repo}/releases', json.dumps({
            'tag_name': TAG, 'name': 'Private: app signing key (keep as a draft)', 'draft': True,
            'body': 'Keeps the Vasek phone app signed the same way, so updates install over the old app. '
                    'Leave this as a draft and do not delete it. Only you can see drafts.'}).encode()))
    call('POST', rel['upload_url'].split('{')[0] + '?name=phrase.txt', phrase.encode(), ctype='application/octet-stream')
    print('Made a new signing phrase and saved it in a private draft release')
print('::add-mask::' + phrase)
with open(sys.argv[1], 'w') as f: f.write(phrase)
