#!/usr/bin/python3

import functools
import json
import logging
import os
import random
import sys
import time

import requests

ENV_API_PATH = 'https://api.catalyst.wmcloud.org/api/environments'
ENV_NAME = f"aw-wf-func-orch-ci-{os.getenv('BASE_ENV_ID')}-{random.randrange(10000, 99999)}"
ENV_URL = f"{ENV_NAME}.catalyst.wmcloud.org"

session = requests.Session()
session.headers.update({
	'Authorization': f"ApiToken {os.getenv('CATALYST_API_TOKEN')}"
})
session.request = functools.partial(session.request, allow_redirects=True)

logger = logging.getLogger()

def rest(url, method='get', **kwargs):
	r = getattr(session, method)(url, timeout=30, **kwargs)
	r.raise_for_status()
	return r

def setup_logger():
	stdout_handler = logging.StreamHandler(sys.stdout)
	stdout_handler.setLevel(logging.INFO)
	# Prevent printing WARNING, ERROR and CRITICAL
	stdout_handler.addFilter(
		lambda record: record.levelno not in [logging.WARNING, logging.ERROR, logging.CRITICAL]
	)

	stderr_handler = logging.StreamHandler(sys.stderr)
	stderr_handler.setLevel(logging.WARNING)

	formatter = logging.Formatter('%(levelname)s: %(message)s')
	stdout_handler.setFormatter(formatter)
	stderr_handler.setFormatter(formatter)

	logger.setLevel(logging.INFO)
	logger.addHandler(stdout_handler)
	logger.addHandler(stderr_handler)

def create_env():
	try:
		return rest(ENV_API_PATH, 'post', json={
			'name': ENV_NAME,
			'chartName': 'wikifunctions',
			'values': {
				'mediawikiUrl': ENV_URL,
				'images': { 'functionOrchestrator': os.getenv('FO_IMAGE') }
			}
		}).json()
	except Exception as e:
		logger.error("Failed to create Wikifunctions environment: %s", e)
		sys.exit(1)

def stream_creation_logs(env):
	for wait in [5] * 6:
		# Wait a little bit for the logs to become available
		# TODO: We need a more client-friendly handling in Catalyst itself
		time.sleep(wait)
		try:
			res = rest(f"{ENV_API_PATH}/{env['id']}/logs?stream=wikifunctions/install-mediawiki", stream=True)
			for log_event in res.iter_lines():
				event_str = log_event.decode('utf-8')
				if event_str.startswith('data:'):
					event_json = json.loads(event_str.removeprefix('data:'))
					log = event_json['logs'][0]
					logger.info(f"{log['timestamp']}: {log['log']}")
			return
		except Exception as e:
			if not isinstance(e, requests.HTTPError):
				logger.error("Error while retrieving logs: %s", e)
	logger.error('Environment logs are still not ready. Failing')
	sys.exit(1)

def check_status(env):
	for wait in [5] * 6:
		time.sleep(wait)
		try:
			res = rest(f"{ENV_API_PATH}/{env['id']}").json()
			if res['status'] == 'running':
				logger.info(f"Environment is ready and reachable at https://{ENV_URL}. Enjoy!")
				return
		except Exception as e:
			logger.error("Error while checking environment creation status: %s", e)
	env_status = res['status'] if res is not None else 'unknown'
	logger.error(f"Environment is still not ready. Last seen status is '{env_status}'")
	sys.exit(1)

if __name__ == '__main__':
	setup_logger()

	env = create_env()
	logger.info("Environment creation started. Streaming logs a soon as they are available")
	stream_creation_logs(env)
	logger.info("Creation logs completed. Will check for environment availability now")
	check_status(env)
