'use strict';

const { makeMappedResultEnvelope } = require( '../../../../function-schemata/javascript/src/utils.js' );
const { readJSON } = require( '../../../../src/fileUtils.js' );
const { testInputsDir, testOutputsDir } = require( '../../../utils/testFileUtils.js' );
const { attemptOrchestration } = require( '../mswTestRunner.js' );
const { getServerWithMocks } = require( '../../../utils/mockUtils.js' );
const { FirstImplementationSelector, RandomImplementationSelector } = require( '../../../../src/implementationSelector.js' );

describe( 'mockedServices – Implementation selector tests', function () {

	const { evaluatorStub, mockServiceWorker } = getServerWithMocks();

	before( () => {
		mockServiceWorker.listen();
	} );

	afterEach( () => {
		evaluatorStub.reset();
		mockServiceWorker.resetHandlers();
	} );

	after( () => {
		mockServiceWorker.close();
	} );

	// Function call to Z804

	attemptOrchestration(
		/* testName= */ 'function call for Z804, without a selector over-ride',
		/* functionCall= */ readJSON( testInputsDir( 'Z804.json' ) ),
		/* expectedResultFile= */ testOutputsDir( 'Z804_expected.json' )
	);

	attemptOrchestration(
		/* testName= */ 'function call for Z804, with FirstImplementationSelector',
		/* functionCall= */ readJSON( testInputsDir( 'Z804.json' ) ),
		/* expectedResultFile= */ testOutputsDir( 'Z804_expected.json' ),
		/* expectedErrorFile= */ null,
		/* setUpStubs= */ null,
		/* expectedExtraMetadata= */ [],
		/* expectedMissingMetadata= */ [],
		/* implementationSelector= */ new FirstImplementationSelector()
	);

	attemptOrchestration(
		/* testName= */ 'function call for Z804, with RandomImplementationSelector',
		/* functionCall= */ readJSON( testInputsDir( 'Z804.json' ) ),
		/* expectedResultFile= */ testOutputsDir( 'Z804_expected.json' ),
		/* expectedErrorFile= */ null,
		/* setUpStubs= */ null,
		/* expectedExtraMetadata= */ [],
		/* expectedMissingMetadata= */ [],
		/* implementationSelector= */ new RandomImplementationSelector()
	);

	// Evaluated function call

	{
		const setUpStubs = () => {
			evaluatorStub.setZId( 'Z410', ( unused ) => makeMappedResultEnvelope( { Z1K1: 'Z6', Z6K1: '13' }, null ) ); // eslint-disable-line no-unused-vars
		};
		attemptOrchestration(
			/* testName= */ 'evaluated function call, without a selector over-ride',
			/* functionCall= */ readJSON( testInputsDir( 'evaluated.json' ) ),
			/* expectedResultFile= */ testOutputsDir( 'evaluated-13.json' ),
			/* expectedErrorFile= */ null,
			setUpStubs,
			/* expectedExtraMetadata= */ [],
			/* expectedMissingMetadata= */ [ 'implementationId' ]
		);
	}

	{
		const setUpStubs = () => {
			evaluatorStub.setZId( 'Z410', ( unused ) => makeMappedResultEnvelope( { Z1K1: 'Z6', Z6K1: '13' }, null ) ); // eslint-disable-line no-unused-vars
		};
		attemptOrchestration(
			/* testName= */ 'evaluated function call, with FirstImplementationSelector',
			/* functionCall= */ readJSON( testInputsDir( 'evaluated.json' ) ),
			/* expectedResultFile= */ testOutputsDir( 'evaluated-13.json' ),
			/* expectedErrorFile= */ null,
			setUpStubs,
			/* expectedExtraMetadata= */ [],
			/* expectedMissingMetadata= */ [ 'implementationId' ],
			/* implementationSelector= */ new FirstImplementationSelector()
		);
	}

	{
		const setUpStubs = () => {
			evaluatorStub.setZId( 'Z410', ( unused ) => makeMappedResultEnvelope( { Z1K1: 'Z6', Z6K1: '13' }, null ) ); // eslint-disable-line no-unused-vars
		};
		attemptOrchestration(
			/* testName= */ 'evaluated function call, with RandomImplementationSelector',
			/* functionCall= */ readJSON( testInputsDir( 'evaluated.json' ) ),
			/* expectedResultFile= */ testOutputsDir( 'evaluated-13.json' ),
			/* expectedErrorFile= */ null,
			setUpStubs,
			/* expectedExtraMetadata= */ [],
			/* expectedMissingMetadata= */ [ 'implementationId' ],
			/* implementationSelector= */ new RandomImplementationSelector()
		);
	}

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
			/* functionCall= */ readJSON( testInputsDir( 'multiple-implementations.json' ) ),
			/* expectedResultFile= */ testOutputsDir( 'multiple-implementations_expected.json' ),
			/* expectedErrorFile= */ null,
			/* setUpStubs= */ null,
			/* expectedExtraMetadata= */ [],
			/* expectedMissingMetadata= */ [ 'implementationId' ],
			/* implementationSelector= */ new SecondImplementationSelector()
		);
	}

	attemptOrchestration(
		/* testName= */ 'first implementation\'s programming language is nonexistent',
		/* functionCall= */ readJSON( testInputsDir( 'first-implementation-programming-language-nonexistent.json' ) ),
		/* expectedResultFile= */ testOutputsDir( 'first-implementation-nonexistent_expected.json' ),
		/* expectedErrorFile= */ null,
		/* setUpStubs= */ null,
		/* expectedExtraMetadata= */ [],
		/* expectedMissingMetadata= */ [ 'implementationId' ],
		/* implementationSelector= */ new FirstImplementationSelector()
	);

	attemptOrchestration(
		/* testName= */ 'first implementation\'s evaluator is down',
		/* functionCall= */ readJSON( testInputsDir( 'first-implementation-evaluator-down.json' ) ),
		/* expectedResultFile= */ testOutputsDir( 'first-implementation-evaluator-down_expected.json' ),
		/* expectedErrorFile= */ null,
		/* setUpStubs= */ null,
		/* expectedExtraMetadata= */ [],
		/* expectedMissingMetadata= */ [ 'implementationId' ],
		/* implementationSelector= */ new FirstImplementationSelector()
	);
} );
