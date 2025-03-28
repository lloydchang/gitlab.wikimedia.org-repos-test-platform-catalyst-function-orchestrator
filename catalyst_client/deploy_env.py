#!/usr/bin/python3

import json
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from common import ENV_API_PATH, logger, rest

ENV_NAME = f"aw-wf-func-orch-ci-{os.getenv('CI_JOB_ID')}"
ENV_URL = f"{ENV_NAME}.catalyst.wmcloud.org"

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
	env = create_env()
	logger.info("Environment creation started. Streaming logs a soon as they are available")
	stream_creation_logs(env)
	logger.info("Creation logs completed. Will check for environment availability now")
	check_status(env)
