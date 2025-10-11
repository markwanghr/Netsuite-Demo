#! /usr/bin/env python3

import requests
import logging
logging.basicConfig(filename='logs.txt', level=logging.DEBUG)

from pathlib import Path
import datetime
import jwt # PyJWT

GRANT_TYPE = "client_credentials"
CLIENT_ASSERTION_TYPE = 'urn:ietf:params:oauth:client-assertion-type:jwt-bearer'
CLIENT_ID = ""
TOKEN_ENDPOINT_URL = "https://{company}.suitetalk.api.netsuite.com/services/rest/auth/oauth2/v1/token"
CONNECT_ENDPOINT_URL = "https://{company}.suitetalk.api.netsuite.com/services/rest/auth/oauth2/v1/token"

CERTIFICATE_ID = ""
CERTIFICATE_KEY_FILE = Path("./private.pem")

SCOPES = ['restlets']


def main():
    now = datetime.datetime.utcnow()
    payload = {
        'iss': CLIENT_ID,
        'scope': SCOPES,
        'aud': CONNECT_ENDPOINT_URL,
        'iat': now,
        'exp': now + datetime.timedelta(hours=1)
    }

#     print("now", now)
#     print("now + datetime.timedelta(hours=1)", now + datetime.timedelta(hours=1))
    private_key = CERTIFICATE_KEY_FILE.read_bytes()

    jwt_assertion = jwt.encode(payload, private_key, algorithm="SHA256", headers={'kid': CERTIFICATE_ID, 'alg': 'ES256', 'typ': 'JWT'}) #alg 根据证书类型判断
    print("jwt_assertion", jwt_assertion)
    data = {
            'grant_type': GRANT_TYPE,
            'client_assertion_type': CLIENT_ASSERTION_TYPE,
            'client_assertion': jwt_assertion,
    }
    resp = requests.post(TOKEN_ENDPOINT_URL, data=data)
    data = resp.json()
    print("TOKEN_ENDPOINT_URL", TOKEN_ENDPOINT_URL)
    print("resp.status_code", resp.status_code)
    print("resp.raw", resp.raw)
    print("data", data)
    logging.debug("Received '%s'    [%d]:     %s", TOKEN_ENDPOINT_URL, resp.status_code, resp.raw)
    logging.debug("returnBody %s", data)
    assert data["access_token"]



if __name__ == '__main__':
    main()

