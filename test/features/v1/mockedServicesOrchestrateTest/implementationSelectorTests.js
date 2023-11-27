'use strict';

const { setupServer } = require( 'msw/node' );
const { readJSON } = require( '../../../../src/fileUtils.js' );
const { testDataDir } = require( '../../../utils/testFileUtils.js' );
const { MediaWikiStub, EvaluatorStub, mockMediaWiki, mockEvaluator, mockLocalhost } = require( '../../../mockUtils.js' );
const { attemptOrchestration, WIKI_URI, EVAL_URI } = require( './../mswTestRunner.js' );

const { makeMappedResultEnvelope } = require( '../../../../function-schemata/javascript/src/utils.js' );
const { FirstImplementationSelector, RandomImplementationSelector } = require( '../../../../src/implementationSelector' );

describe( 'mockedServices – Implementation selector tests', function () { // eslint-disable-line no-undef
	const wikiStub = new MediaWikiStub();
	const evaluatorStub = new EvaluatorStub();

	const mockServiceWorker = setupServer(
		mockMediaWiki( WIKI_URI, wikiStub ),
		mockEvaluator( EVAL_URI, evaluatorStub ),
		mockLocalhost()
	);

	before( async () => { // eslint-disable-line no-undef
		// Set evaluator response for test "evaluated function call"
		evaluatorStub.setZId( 'Z1000', ( unused ) => makeMappedResultEnvelope( { Z1K1: 'Z6', Z6K1: '13' }, null ) ); // eslint-disable-line no-unused-vars

		return mockServiceWorker.listen();
	} );

	after( () => { // eslint-disable-line no-undef
		return mockServiceWorker.resetHandlers();
	} );

	// Function call to Z804

	attemptOrchestration(
		/* testName= */ 'function call for Z804, without a selector over-ride',
		/* functionCall= */ readJSON( testDataDir( 'Z804.json' ) ),
		/* expectedResult= */ null,
		/* expectedResultFile= */ testDataDir( 'Z804_expected.json' ),
		/* expectedErrorState= */ true,
		/* expectedErrorValue= */ null,
		/* expectedErrorFile= */ null,
		/* expectedExtraMetadata= */[],
		/* expectedMissingMetadata= */[],
		/* implementationSelector= */ null
	);

	attemptOrchestration(
		/* testName= */ 'function call for Z804, with FirstImplementationSelector',
		/* functionCall= */ readJSON( testDataDir( 'Z804.json' ) ),
		/* expectedResult= */ null,
		/* expectedResultFile= */ testDataDir( 'Z804_expected.json' ),
		/* expectedErrorState= */ true,
		/* expectedErrorValue= */ null,
		/* expectedErrorFile= */ null,
		/* expectedExtraMetadata= */[],
		/* expectedMissingMetadata= */[],
		/* implementationSelector= */ new FirstImplementationSelector()
	);

	attemptOrchestration(
		/* testName= */ 'function call for Z804, with RandomImplementationSelector',
		/* functionCall= */ readJSON( testDataDir( 'Z804.json' ) ),
		/* expectedResult= */ null,
		/* expectedResultFile= */ testDataDir( 'Z804_expected.json' ),
		/* expectedErrorState= */ true,
		/* expectedErrorValue= */ null,
		/* expectedErrorFile= */ null,
		/* expectedExtraMetadata= */[],
		/* expectedMissingMetadata= */[],
		/* implementationSelector= */ new RandomImplementationSelector()
	);

	// Evaluated function call

	attemptOrchestration(
		/* testName= */ 'evaluated function call, without a selector over-ride',
		/* functionCall= */ readJSON( testDataDir( 'evaluated.json' ) ),
		/* expectedResult= */ null,
		/* expectedResultFile= */ testDataDir( 'evaluated-13.json' ),
		/* expectedErrorState= */ false,
		/* expectedErrorValue= */ null,
		/* expectedErrorFile= */ null,
		/* expectedExtraMetadata= */[],
		/* expectedMissingMetadata= */[ 'implementationId' ],
		/* implementationSelector= */ null
	);

	attemptOrchestration(
		/* testName= */ 'evaluated function call, with FirstImplementationSelector',
		/* functionCall= */ readJSON( testDataDir( 'evaluated.json' ) ),
		/* expectedResult= */ null,
		/* expectedResultFile= */ testDataDir( 'evaluated-13.json' ),
		/* expectedErrorState= */ false,
		/* expectedErrorValue= */ null,
		/* expectedErrorFile= */ null,
		/* expectedExtraMetadata= */[],
		/* expectedMissingMetadata= */[ 'implementationId' ],
		/* implementationSelector= */ new FirstImplementationSelector()
	);

	attemptOrchestration(
		/* testName= */ 'evaluated function call, with RandomImplementationSelector',
		/* functionCall= */ readJSON( testDataDir( 'evaluated.json' ) ),
		/* expectedResult= */ null,
		/* expectedResultFile= */ testDataDir( 'evaluated-13.json' ),
		/* expectedErrorState= */ false,
		/* expectedErrorValue= */ null,
		/* expectedErrorFile= */ null,
		/* expectedExtraMetadata= */[],
		/* expectedMissingMetadata= */[ 'implementationId' ],
		/* implementationSelector= */ new RandomImplementationSelector()
	);

	{
		class SecondImplementationSelector {
			* generate( implementations ) {
				yield implementations[ 1 ];
				yield implementations[ 0 ];
				for ( let i = 2; i < implementations.length; ++i ) {
					yield implementations[ i ];
				}
			}
		}

		attemptOrchestration(
			/* testName= */ 'multiple implementations',
			/* functionCall= */ readJSON( testDataDir( 'multiple-implementations.json' ) ),
			/* expectedResult= */ null,
			/* expectedResultFile= */ testDataDir( 'multiple-implementations_expected.json' ),
			/* expectedErrorState= */ false,
			/* expectedErrorValue= */ null,
			/* expectedErrorFile= */ null,
			/* expectedExtraMetadata= */[],
			/* expectedMissingMetadata= */[ 'implementationId' ],
			/* implementationSelector= */ new SecondImplementationSelector()
		);
	}

	attemptOrchestration(
		/* testName= */ 'first implementation\'s programming language is nonexistent',
		/* functionCall= */ readJSON( testDataDir( 'first-implementation-programming-language-nonexistent.json' ) ),
		/* expectedResult= */ null,
		/* expectedResultFile= */ testDataDir( 'first-implementation-nonexistent_expected.json' ),
		/* expectedErrorState= */ false,
		/* expectedErrorValue= */ null,
		/* expectedErrorFile= */ null,
		/* expectedExtraMetadata= */[],
		/* expectedMissingMetadata= */[ 'implementationId' ],
		/* implementationSelector= */ new FirstImplementationSelector()
	);

	attemptOrchestration(
		/* testName= */ 'first implementation\'s evaluator is down',
		/* functionCall= */ readJSON( testDataDir( 'first-implementation-evaluator-down.json' ) ),
		/* expectedResult= */ null,
		/* expectedResultFile= */ testDataDir( 'first-implementation-evaluator-down_expected.json' ),
		/* expectedErrorState= */ false,
		/* expectedErrorValue= */ null,
		/* expectedErrorFile= */ null,
		/* expectedExtraMetadata= */[],
		/* expectedMissingMetadata= */[ 'implementationId' ],
		/* implementationSelector= */ new FirstImplementationSelector()
	);
} );
