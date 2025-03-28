#!/usr/bin/python3

import os
import sys
import time
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from requests.exceptions import HTTPError

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from common import ENV_API_PATH, logger, rest

if __name__ == '__main__':
	try:
		r = rest(ENV_API_PATH)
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
				rest(f"{ENV_API_PATH}/{env['id']}", "delete")
			except HTTPError as e:
				logger.error(f"Failed to delete old environment '{env['name']}': %s", e)
				borked = True
	if borked:
		sys.exit(1)
