'use strict';

const { setupServer } = require( 'msw/node' );
const { readJSON } = require( '../../../../src/fileUtils.js' );
const { testDataDir } = require( '../../../utils/testFileUtils.js' );
const { MediaWikiStub, EvaluatorStub, mockMediaWiki, mockEvaluator, mockLocalhost } = require( '../../../mockUtils.js' );
const { attemptOrchestration, WIKI_URI, EVAL_URI } = require( './../mswTestRunner.js' );

const normalize = require( '../../../../function-schemata/javascript/src/normalize.js' );

describe( 'mockedServices – Bad call tests', function () { // eslint-disable-line no-undef
	const wikiStub = new MediaWikiStub();
	const evaluatorStub = new EvaluatorStub();

	const mockServiceWorker = setupServer(
		mockMediaWiki( WIKI_URI, wikiStub ),
		mockEvaluator( EVAL_URI, evaluatorStub ),
		mockLocalhost()
	);

	before( async () => { // eslint-disable-line no-undef
		return mockServiceWorker.listen();
	} );

	after( () => { // eslint-disable-line no-undef
		return mockServiceWorker.resetHandlers();
	} );

	const testBadFunctionCall = function ( name, zobject, zobjectExpected = null ) {
		// Every case generates the same error, except the zobject appears twice in the error,
		// once in canonical form and once in normal form.  In most cases, zobject works fine
		// as the canonical form, but in a couple edge cases, we use zobjectExpected for that.
		const expectedError = readJSON( testDataDir( 'error-not-fn.json' ) );
		expectedError.Z5K2.Z518K2 = zobjectExpected === null ? zobject : zobjectExpected;
		expectedError.Z5K2.Z518K3.Z5K2.Z502K2.Z5K2.Z511K2.Z99K1 = normalize( zobject ).Z22K1;
		return attemptOrchestration(
			/* testName= */ name,
			/* functionCall= */ zobject,
			/* expectedResult= */ null,
			/* expectedResultFile= */ null,
			/* expectedErrorState= */ true,
			/* expectedErrorValue= */ expectedError,
			/* expectedErrorFile= */ null,
			/* expectedExtraMetadata= */[],
			/* expectedMissingMetadata= */[ 'implementationId', 'implementationType' ],
			/* implementationSelector= */ null
		);
	};

	testBadFunctionCall( 'well-formed empty Z6 string', { Z1K1: 'Z6', Z6K1: '' }, '' );

	testBadFunctionCall( 'return string literal', 'Hello' );

	testBadFunctionCall( 'return string literal with space', 'Hello World!' );

	testBadFunctionCall( 'empty Z6 string', '' );

	testBadFunctionCall( 'messy string', 'This is a [basic] complicated test {string}!' );

	testBadFunctionCall( 'empty list', [], [ 'Z1' ] );

	testBadFunctionCall( 'string singleton list', [ 'Test' ] );

	testBadFunctionCall( 'string multiple list', [ 'Test', 'Test2', 'Test3' ] );

	testBadFunctionCall( 'record singleton list', [ { Z1K1: 'Z60', Z2K1: 'Test' } ] );

	testBadFunctionCall( 'simple double-quoted string', '"test"' );

	testBadFunctionCall( 'empty double-quoted string', '""' );

	testBadFunctionCall( 'well formed Z6 object as string', '{ "Z1K1": "Z6", "Z6K1": "" }' );

	testBadFunctionCall( 'messy double-quoted string', '"This is a [basic] complicated test {string}!"' );

	testBadFunctionCall( 'string empty list', '[]' );

	testBadFunctionCall( 'string singleton list', '["Test"]' );
} );
