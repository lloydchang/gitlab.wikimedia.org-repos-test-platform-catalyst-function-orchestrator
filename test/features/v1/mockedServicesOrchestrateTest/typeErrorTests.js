'use strict';

const { setupServer } = require( 'msw/node' );
const { readJSON } = require( '../../../../src/fileUtils.js' );
const { testDataDir } = require( '../../../utils/testFileUtils.js' );
const { MediaWikiStub, EvaluatorStub, mockMediaWiki, mockEvaluator, mockLocalhost } = require( '../../../mockUtils.js' );
const { attemptOrchestration, WIKI_URI, EVAL_URI } = require( './../mswTestRunner.js' );

describe( 'mockedServices – Type error tests', function () { // eslint-disable-line no-undef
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

	attemptOrchestration(
		/* testName= */ 'argument type error: argument type does not match declared type',
		/* functionCall= */ readJSON( testDataDir( 'invalid_call_argument_not_of_declared_type.json' ) ),
		/* expectedResult= */ null,
		/* expectedResultFile= */ null,
		/* expectedErrorState= */ true,
		/* expectedErrorValue= */ null,
		/* expectedErrorFile= */ testDataDir( 'invalid_call_argument_not_of_declared_type_expected.json' ),
		/* expectedExtraMetadata= */[],
		/* expectedMissingMetadata= */[ 'implementationId' ],
		/* implementationSelector= */ null
	);

	attemptOrchestration(
		/* testName= */ 'return value type error: return value type does not match declared type',
		/* functionCall= */ readJSON( testDataDir( 'invalid_call_return_value_not_of_declared_type.json' ) ),
		/* expectedResult= */ null,
		/* expectedResultFile= */ null,
		/* expectedErrorState= */ true,
		/* expectedErrorValue= */ null,
		/* expectedErrorFile= */ testDataDir( 'invalid_call_return_value_not_of_declared_type_expected.json' ),
		/* expectedExtraMetadata= */[],
		/* expectedMissingMetadata= */[ 'implementationId', 'implementationType' ],
		/* implementationSelector= */ null
	);

	const mapCall = readJSON( testDataDir( 'invalid_key_type_passed_to_Z883.json' ) );
	mapCall.Z883K1 = 'Z1';
	attemptOrchestration(
		/* testName= */ 'argument value error: invalid value for Z883K1 / key type passed to Z883 / Typed Map',
		/* functionCall= */ mapCall,
		/* expectedResult= */ null,
		/* expectedResultFile= */ null,
		/* expectedErrorState= */ true,
		/* expectedErrorValue= */ null,
		/* expectedErrorFile= */ testDataDir( 'invalid_key_type_passed_to_Z883_expected.json' ),
		/* expectedExtraMetadata= */[],
		/* expectedMissingMetadata= */[],
		/* implementationSelector= */ null
	);

	attemptOrchestration(
		/* testName= */ 'input to composition type error: static validation is skipped',
		/* functionCall= */ readJSON( testDataDir( 'skips_static_validation.json' ) ),
		/* expectedResult= */ null,
		/* expectedResultFile= */ null,
		/* expectedErrorState= */ true,
		/* expectedErrorValue= */ null,
		/* expectedErrorFile= */ testDataDir( 'skips_static_validation_expected.json' ),
		/* expectedExtraMetadata= */[],
		/* expectedMissingMetadata= */[ 'implementationId' ],
		/* implementationSelector= */ null,
		// TODO (T327413): Should be false? What is this testing?
		/* doValidate= */ true,
		// TODO (T327412): Re-enable this test once type comparison is stricter.
		/* skip= */ true
	);

} );
