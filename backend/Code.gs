function doGet(e) {
  return handleRequest('GET', e);
}

function doPost(e) {
  return handleRequest('POST', e);
}

function handleRequest(method, e) {
  try {
    const route = e.parameter.route || '';
    
    // Auth bypass for login
    if (method === 'POST' && route === 'login') {
      let body = {};
      if (e.postData && e.postData.contents) {
        body = JSON.parse(e.postData.contents);
      }
      const res = authenticate(body.password);
      if (res.error) return respond(res, 401);
      return respond(res);
    }
    
    // Extract token
    let token = e.parameter.token;
    let body = {};
    if (method === 'POST' && e.postData && e.postData.contents) {
      body = JSON.parse(e.postData.contents);
      if (!token) token = body.token;
    }
    
    // Require Auth for everything else
    if (!isValidToken(token)) {
      return respond({ error: 'Unauthorized. Invalid or expired token.' }, 401);
    }
    
    // Route handlers
    if (method === 'POST' && route === 'logout') {
      return respond(logout(token));
    }
    if (method === 'GET' && route === 'docs') {
      return respond(getDocs(e.parameter));
    }
    if (method === 'POST' && route === 'upload') {
      return respond(uploadDocument(body));
    }
    if (method === 'POST' && route === 'update') {
      return respond(updateDocument(body.id, body.data));
    }
    if (method === 'POST' && route === 'delete') {
      return respond(deleteDocument(body.id));
    }
    if (method === 'GET' && route === 'jenisDokumen') {
      return respond({ list: getJenisDokumenList() });
    }
    if (method === 'POST' && route === 'addJenis') {
      return respond(addJenisDokumen(body.name));
    }
    if (method === 'POST' && route === 'deleteJenis') {
      return respond(deleteJenisDokumen(body.name));
    }
    
    return respond({ error: 'Route not found' }, 404);
  } catch (error) {
    return respond({ error: error.toString() }, 500);
  }
}

function respond(data, code = 200) {
  const payload = JSON.stringify({
    status: code,
    data: data
  });
  return ContentService.createTextOutput(payload).setMimeType(ContentService.MimeType.JSON);
}

// Optional helper for preflight CORS if needed (GAS handles most of it)
function doOptions(e) {
  return ContentService.createTextOutput("").setMimeType(ContentService.MimeType.JSON);
}
