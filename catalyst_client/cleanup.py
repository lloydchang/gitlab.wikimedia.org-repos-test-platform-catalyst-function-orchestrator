#!/usr/bin/python3

import functools
import logging
import os
import sys
import time
from datetime import datetime, timedelta
from requests.exceptions import HTTPError
from zoneinfo import ZoneInfo

import requests

ENV_API_PATH = 'https://api.catalyst.wmcloud.org/api/environments'

session = requests.Session()
session.headers.update({
	'Authorization': f"ApiToken {os.getenv('CATALYST_API_TOKEN')}"
})
session.request = functools.partial(session.request, allow_redirects=True, timeout=30)

if __name__ == '__main__':
	logger = logging.getLogger()

	handler = logging.StreamHandler()
	handler.setLevel(logging.INFO)
	formatter = logging.Formatter('%(levelname)s: %(message)s')
	handler.setFormatter(formatter)

	logger.setLevel(logging.INFO)
	logger.addHandler(handler)

	try:
		r = session.get(ENV_API_PATH)
		r.raise_for_status()
	except HTTPError as e:
		logger.error("Failed to get environments: %s", e)
		sys.exit(1)

	envs = r.json()
	now = datetime.now(ZoneInfo(time.tzname[0]))
	borked = False
	for env in envs:
		createdAt = datetime.fromisoformat(env['createdAt'])
		ttl = float(os.getenv('ENV_TTL_DAYS', 2))
		if now - createdAt > timedelta(days=ttl):
			try:
				logger.info(f"Deleting old environment '{env['name']}'")
				r = session.delete(f"{ENV_API_PATH}/{env['id']}")
				r.raise_for_status()
			except HTTPError as e:
				logger.error(f"Failed to delete old environment '{env['name']}': %s", e)
				borked = True
	if borked:
		sys.exit(1)


