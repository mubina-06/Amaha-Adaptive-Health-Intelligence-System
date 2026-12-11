import urllib.request, json, sys
sys.stdout.reconfigure(encoding='utf-8')
base = 'http://localhost:8000'

def req(method, path, body=None, token=None):
    headers = {'Content-Type': 'application/json'}
    if token: headers['Authorization'] = 'Bearer ' + token
    data = json.dumps(body).encode() if body else None
    r = urllib.request.urlopen(urllib.request.Request(base+path, data=data, headers=headers, method=method), timeout=10)
    if r.status == 204: return None
    return json.loads(r.read())

# Login
r = urllib.request.urlopen(urllib.request.Request(base+'/api/auth/token', data=b'username=demotest99&password=pass1234', headers={'Content-Type':'application/x-www-form-urlencoded'}))
token = json.loads(r.read())['access_token']
print('Login OK')

# Create test patient
p = req('POST', '/api/patients', {'name': 'Test RecycleBin Patient', 'age': 30}, token)
pid = p['id']
print(f'Created: {p["name"]} ({pid[:8]})')

# Soft delete
req('DELETE', f'/api/patients/{pid}', token=token)
print('Soft-deleted')

# List active - should NOT appear
active = req('GET', '/api/patients?page=1&page_size=50', token=token)
names = [x['name'] for x in active['items']]
assert 'Test RecycleBin Patient' not in names, 'Should be hidden from active list'
print(f'Active list: {len(active["items"])} patients - deleted patient hidden OK')

# List deleted - SHOULD appear
deleted = req('GET', '/api/patients/deleted', token=token)
dnames = [x['name'] for x in deleted]
assert 'Test RecycleBin Patient' in dnames, 'Should appear in deleted list'
print(f'Recycle bin: {len(deleted)} patients - deleted patient visible OK')

# Restore
req('POST', f'/api/patients/{pid}/restore', token=token)
print('Restored')

# List active again - should be back
active2 = req('GET', '/api/patients?page=1&page_size=50', token=token)
names2 = [x['name'] for x in active2['items']]
assert 'Test RecycleBin Patient' in names2, 'Should be back in active list'
print(f'Active list after restore: {len(active2["items"])} patients - restored OK')

# Hard delete
req('DELETE', f'/api/patients/{pid}/permanent', token=token)
print('Hard-deleted permanently')

active3 = req('GET', '/api/patients?page=1&page_size=50', token=token)
deleted3 = req('GET', '/api/patients/deleted', token=token)
names3 = [x['name'] for x in active3['items']] + [x['name'] for x in deleted3]
assert 'Test RecycleBin Patient' not in names3
print('Permanently gone from both lists OK')
print()
print('ALL TESTS PASSED')
