function authenticate(password) {
  const props = PropertiesService.getScriptProperties();
  const validPassword = props.getProperty('PASSWORD');
  
  if (!validPassword) {
    return { error: 'Server configuration error: PASSWORD not set.' };
  }
  
  if (password !== validPassword) {
    return { error: 'Invalid password' };
  }
  
  const token = generateToken();
  const cache = CacheService.getScriptCache();
  // Valid for 12 hours (43200 seconds)
  cache.put(token, 'valid', 43200);
  
  return { 
    token: token, 
    expiresAt: new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString() 
  };
}

function generateToken() {
  return Utilities.getUuid();
}

function isValidToken(token) {
  if (!token) return false;
  const cache = CacheService.getScriptCache();
  return cache.get(token) !== null;
}

function logout(token) {
  if (token) {
    const cache = CacheService.getScriptCache();
    cache.remove(token);
  }
  return { ok: true };
}
