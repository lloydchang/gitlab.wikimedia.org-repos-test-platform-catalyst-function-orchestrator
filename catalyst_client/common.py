import functools
import logging
import os

import requests

ENV_API_PATH = 'https://api.catalyst.wmcloud.org/api/environments'

logger = logging.getLogger()
handler = logging.StreamHandler()
handler.setLevel(logging.INFO)
formatter = logging.Formatter('%(levelname)s: %(message)s')
handler.setFormatter(formatter)
logger.setLevel(logging.INFO)
logger.addHandler(handler)

session = requests.Session()
session.headers.update({
	'Authorization': f"ApiToken {os.getenv('CATALYST_API_TOKEN')}"
})
session.request = functools.partial(session.request, allow_redirects=True, timeout=60)

def rest(url, method='get', **kwargs):
	r = getattr(session, method)(url, **kwargs)
	r.raise_for_status()
	return r