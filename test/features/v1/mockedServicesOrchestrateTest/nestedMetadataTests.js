'use strict';

const assert = require( '../../../utils/assert.js' );
const canonicalize = require( '../../../../function-schemata/javascript/src/canonicalize.js' );
const { getTestInvariants } = require( '../../../utils/mockUtils.js' );
const { getZMapValue } = require( '../../../../function-schemata/javascript/src/utils.js' );
const { orchestrate } = require( '../../../../src/orchestrate.js' );
const { readJSON } = require( '../../../../src/fileUtils.js' );
const { testInputsDir, testOutputsDir } = require( '../../../utils/testFileUtils.js' );

async function runNestedMetadataTest( invariants, expectedNestedMetadata ) {
	const functionCall = readJSON( testInputsDir( 'Z872_filter_function_call.json' ) );
	const envelope = await orchestrate( functionCall, invariants );
	let actualNestedMetadata = getZMapValue(
		envelope.Z22K2,
		{
			Z1K1: 'Z6',
			Z6K1: 'nestedMetadata'
		}
	);
	if ( actualNestedMetadata !== undefined ) {
		actualNestedMetadata = canonicalize( actualNestedMetadata ).Z22K1;
	}
	assert.deepEqual( actualNestedMetadata, expectedNestedMetadata );
}

describe( 'nested metadata test', function () {

	it( 'nested metadata is added when feature flag is set', async function () {
		const invariants = getTestInvariants(
			{
				doValidate: true,
				remainingTime: 15,
				wikiUri: 'unimportant',
				evaluatorUri: 'unimportant',
				requestId: 'nested-metadata-test',
				addNestedMetadata: true
			}
		);
		const expectedNestedMetadata = readJSON( testOutputsDir( 'nested-metadata_expected.json' ) );
		await runNestedMetadataTest( invariants, expectedNestedMetadata );
	} );

	it( 'nested metadata is absent when feature flag is not set', async function () {
		const invariants = getTestInvariants(
			{
				doValidate: true,
				remainingTime: 15,
				wikiUri: 'unimportant',
				evaluatorUri: 'unimportant',
				requestId: 'nested-metadata-test'
				// addNestedMetadata is implicitly undefined/false-y
			}
		);
		const expectedNestedMetadata = undefined;
		await runNestedMetadataTest( invariants, expectedNestedMetadata );
	} );

} );
