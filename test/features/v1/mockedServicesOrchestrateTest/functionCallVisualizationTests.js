'use strict';

const assert = require( '../../../utils/assert.js' );

const { isZ24 } = require( '../../../../src/utils.js' );
const { orchestrate } = require( '../../../../src/orchestrate.js' );

const { getServerWithMocks, getTestInvariants, EVAL_URI, WIKI_URI, WIKIDATA_URI } = require( '../../../utils/mockUtils.js' );
const { writeJSON } = require( '../../../utils/testFileUtils.js' );
const { InvariantsWithTrace, wrapFunctionsWithTrace } = require( '../../../utils/visualizeCallTrees.js' );

describe( 'visualize function execution tree tests', () => {

	let writeTrees = false;

	const {
		evaluatorStub, mockServiceWorker, wikiStub, wikidataStub
	} = getServerWithMocks();

	before( () => {
		wrapFunctionsWithTrace();
		mockServiceWorker.listen();
		for ( const argument of process.argv ) {
			if ( argument === '--write-trees' ) {
				writeTrees = true;
				break;
			}
		}
	} );

	afterEach( () => {
		evaluatorStub.reset();
		wikiStub.reset();
		wikidataStub.reset();
		mockServiceWorker.resetHandlers();
	} );

	after( () => {
		mockServiceWorker.close();
	} );

	async function runTest( functionCall, expectedSize, fileName ) {
		const oldInvariants = getTestInvariants(
			{
				doValidate: true,
				remainingTime: 15,
				evalUri: EVAL_URI,
				wikiUri: WIKI_URI,
				wikidataUri: WIKIDATA_URI,
				requestId: 'visualization',
				useWikidata: true
			}
		);
		const invariants = new InvariantsWithTrace(
			/* traceTree= */ null,
			oldInvariants.resolver_,
			oldInvariants.evaluators_,
			oldInvariants.orchestratorConfig_,
			oldInvariants.getRemainingTime_,
			oldInvariants.requestId_,
			oldInvariants.logger_,
			oldInvariants.req_,
			oldInvariants.rateLimiter_
		);
		const result = await orchestrate( functionCall, invariants );
		assert.deepEqual( isZ24( result.Z22K1 ), false );

		const tree = invariants.getTree();
		tree.calculateSizes();
		if ( writeTrees ) {
			writeJSON( tree.asJSON(), fileName );
		}
		assert.deepEqual( expectedSize, tree.getSize() );
	}

	it( 'debug trace for simple Echo', async () => {
		const functionCall = {
			Z1K1: 'Z7',
			Z7K1: 'Z801',
			Z801K1: 'Z801'
		};
		await runTest( functionCall, 19, 'simple_echo_debug_trace.json' );
	} );

} );
