'use strict';

const { setupServer } = require( 'msw/node' );
const { readJSON } = require( '../../../../src/fileUtils.js' );
const { testDataDir } = require( '../../../utils/testFileUtils.js' );
const { MediaWikiStub, EvaluatorStub, mockMediaWiki, mockEvaluator, mockLocalhost } = require( '../../../mockUtils.js' );
const { attemptOrchestration, WIKI_URI, EVAL_URI } = require( './../mswTestRunner.js' );

describe( 'mockedServices – Argumment error tests', function () {
	const wikiStub = new MediaWikiStub();
	const evaluatorStub = new EvaluatorStub();

	const mockServiceWorker = setupServer(
		mockMediaWiki( WIKI_URI, wikiStub ),
		mockEvaluator( EVAL_URI, evaluatorStub ),
		mockLocalhost()
	);

	before( async () => {
		return mockServiceWorker.listen();
	} );

	after( () => {
		return mockServiceWorker.resetHandlers();
	} );

	wikiStub.setZId( 'Z12422', {
		Z1K1: 'Z2',
		Z2K1: { Z1K1: 'Z6', Z6K1: 'Z12422' },
		Z2K2: readJSON( testDataDir( 'misnamed-argument-Z12422.json' ) )
	} );

	attemptOrchestration(
		/* testName= */ 'argument name error: misnamed argument',
		/* functionCall= */ readJSON( testDataDir( 'invalid_call_misnamed_argument.call.json' ) ),
		/* expectedResult= */ null,
		/* expectedResultFile= */ null,
		/* expectedErrorState= */ true,
		/* expectedErrorValue= */ null,
		/* expectedErrorFile= */ testDataDir( 'invalid_call_misnamed_argument.expected.json' ),
		/* expectedExtraMetadata= */[],
		/* expectedMissingMetadata= */[ 'implementationId' ],
		/* implementationSelector= */ null
	);

	wikiStub.setZId( 'Z12423', {
		Z1K1: 'Z2',
		Z2K1: { Z1K1: 'Z6', Z6K1: 'Z12423' },
		Z2K2: readJSON( testDataDir( 'misnamed-argument-Z12423.json' ) )
	} );

	attemptOrchestration(
		/* testName= */ 'argument name error: list type misnamed argument',
		/* functionCall= */ readJSON( testDataDir( 'invalid_call_misnamed_argument_list.call.json' ) ),
		/* expectedResult= */ null,
		/* expectedResultFile= */ null,
		/* expectedErrorState= */ true,
		/* expectedErrorValue= */ null,
		/* expectedErrorFile= */ testDataDir( 'invalid_call_misnamed_argument_list.expected.json' ),
		/* expectedExtraMetadata= */[],
		/* expectedMissingMetadata= */[ 'implementationId' ],
		/* implementationSelector= */ null
	);

	wikiStub.setZId( 'Z12422', {
		Z1K1: 'Z2',
		Z2K1: { Z1K1: 'Z6', Z6K1: 'Z12422' },
		Z2K2: readJSON( testDataDir( 'misnamed-argument-Z12422.json' ) )
	} );

	attemptOrchestration(
		/* testName= */ 'argument error: missing argument',
		/* functionCall= */ readJSON( testDataDir( 'invalid_call_missing_argument.call.json' ) ),
		/* expectedResult= */ null,
		/* expectedResultFile= */ null,
		/* expectedErrorState= */ true,
		/* expectedErrorValue= */ null,
		/* expectedErrorFile= */ testDataDir( 'invalid_call_missing_argument.expected.json' ),
		/* expectedExtraMetadata= */[],
		// Error gets returned before implementation is selected
		/* expectedMissingMetadata= */[ 'implementationId', 'implementationType' ],
		/* implementationSelector= */ null
	);

} );
