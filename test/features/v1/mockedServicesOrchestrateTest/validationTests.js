'use strict';

const { setupServer } = require( 'msw/node' );
const { readJSON } = require( '../../../../src/fileUtils.js' );
const { testDataDir } = require( '../../../utils/testFileUtils.js' );
const { MediaWikiStub, EvaluatorStub, mockMediaWiki, mockEvaluator, mockLocalhost } = require( '../../../mockUtils.js' );
const { attemptOrchestration, WIKI_URI, EVAL_URI } = require( './../mswTestRunner.js' );

describe( 'mockedServices – Validation tests', function () { // eslint-disable-line no-undef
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
		/* testName= */ 'validation error: invalid argument key for function call',
		/* functionCall= */ readJSON( testDataDir( 'invalid_call_argument_key.json' ) ),
		/* expectedResult= */ null,
		/* expectedResultFile= */ null,
		/* expectedErrorState= */ true,
		/* expectedErrorValue= */ null,
		/* expectedErrorFile= */ testDataDir( 'invalid_call_argument_key_expected.json' ),
		/* expectedExtraMetadata= */ [],
		// Error gets returned before implementation is selected
		/* expectedMissingMetadata= */ [ 'implementationId', 'implementationType' ],
		/* implementationSelector= */ null
	);

	attemptOrchestration(
		/* testName= */ 'validation error: invalid argument type for function call',
		/* functionCall= */ readJSON( testDataDir( 'invalid_call_argument_type.json' ) ),
		/* expectedResult= */ null,
		/* expectedResultFile= */ null,
		/* expectedErrorState= */ true,
		/* expectedErrorValue= */ null,
		/* expectedErrorFile= */ testDataDir( 'invalid_call_argument_type_expected.json' ),
		/* expectedExtraMetadata= */ [],
		// Error gets returned before implementation is selected
		/* expectedMissingMetadata= */ [],
		/* implementationSelector= */ null
	);

	attemptOrchestration(
		/* testName= */ 'validation error: invalid argument type for function call but doValidate=false',
		/* functionCall= */ readJSON( testDataDir( 'invalid_call_argument_type.json' ) ),
		/* expectedResult= */ null,
		/* expectedResultFile= */ null,
		/* expectedErrorState= */ true,
		/* expectedErrorValue= */ null,
		/* expectedErrorFile= */ testDataDir( 'dont_validate_invalid_call_argument_type_expected.json' ),
		/* expectedExtraMetadata= */ [],
		// Error gets returned before implementation is selected
		/* expectedMissingMetadata= */ [ 'implementationId', 'implementationType' ],
		/* implementationSelector= */ null,
		/* doValidate= */ false
	);

	attemptOrchestration(
		/* testName= */ 'validation error: invalid duplicated argument key in function definition',
		/* functionCall= */ readJSON( testDataDir( 'invalid_key_duplicated.json' ) ),
		/* expectedResult= */ null,
		/* expectedResultFile= */ null,
		/* expectedErrorState= */ true,
		/* expectedErrorValue= */ null,
		/* expectedErrorFile= */ testDataDir( 'invalid_key_duplicated_expected.json' ),
		/* expectedExtraMetadata= */ [],
		// Error gets returned before implementation is selected
		/* expectedMissingMetadata= */ [ 'implementationId', 'implementationType' ],
		/* implementationSelector= */ null
	);

	attemptOrchestration(
		/* testName= */ 'validation error: invalid key for first argument in function definition',
		/* functionCall= */ readJSON( testDataDir( 'invalid_key_first_name.json' ) ),
		/* expectedResult= */ null,
		/* expectedResultFile= */ null,
		/* expectedErrorState= */ true,
		/* expectedErrorValue= */ null,
		/* expectedErrorFile= */ testDataDir( 'invalid_key_first_name_expected.json' ),
		/* expectedExtraMetadata= */ [],
		// Error gets returned before implementation is selected
		/* expectedMissingMetadata= */ [ 'implementationId', 'implementationType' ],
		/* implementationSelector= */ null
	);

	attemptOrchestration(
		/* testName= */ 'validation error: invalid key for first argument in function definition but doValidate=false',
		/* functionCall= */ readJSON( testDataDir( 'invalid_key_first_name.json' ) ),
		/* expectedResult= */ null,
		/* expectedResultFile= */ null,
		/* expectedErrorState= */ true,
		/* expectedErrorValue= */ null,
		/* expectedErrorFile= */ testDataDir( 'dont_validate_invalid_key_first_name_expected.json' ),
		/* expectedExtraMetadata= */ [],
		// Error gets returned before implementation is selected
		/* expectedMissingMetadata= */ [],
		/* implementationSelector= */ null,
		/* doValidate= */ false
	);

	attemptOrchestration(
		/* testName= */ 'validation error: invalid key name for argument in function definition',
		/* functionCall= */ readJSON( testDataDir( 'invalid_key_name.json' ) ),
		/* expectedResult= */ null,
		/* expectedResultFile= */ null,
		/* expectedErrorState= */ true,
		/* expectedErrorValue= */ null,
		/* expectedErrorFile= */ testDataDir( 'invalid_key_name_expected.json' ),
		/* expectedExtraMetadata= */ [],
		// Error gets returned before implementation is selected
		/* expectedMissingMetadata= */ [ 'implementationId', 'implementationType' ],
		/* implementationSelector= */ null
	);

	attemptOrchestration(
		/* testName= */ 'validation error: invalid non-sequential key for argument in function definition',
		/* functionCall= */ readJSON( testDataDir( 'invalid_key_nonsequential.json' ) ),
		/* expectedResult= */ null,
		/* expectedResultFile= */ null,
		/* expectedErrorState= */ true,
		/* expectedErrorValue= */ null,
		/* expectedErrorFile= */ testDataDir( 'invalid_key_nonsequential_expected.json' ),
		/* expectedExtraMetadata= */ [],
		// Error gets returned before implementation is selected
		/* expectedMissingMetadata= */ [ 'implementationId', 'implementationType' ],
		/* implementationSelector= */ null
	);
} );
