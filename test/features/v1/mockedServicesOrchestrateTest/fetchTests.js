'use strict';

const assert = require( '../../../utils/assert.js' );
const { readJSON } = require( '../../../../src/utils.js' );
const { testObjectsDir, testOutputsDir } = require( '../../../utils/testFileUtils.js' );
const { attemptOrchestration } = require( '../mswTestRunner.js' );
const { getServerWithMocks } = require( '../../../utils/mockUtils.js' );

describe( 'mockedServices – fetch tests', () => {

	const { wikiStub, mockServiceWorker } = getServerWithMocks();

	before( () => {
		mockServiceWorker.listen();
	} );

	afterEach( () => {
		wikiStub.reset();
		mockServiceWorker.resetHandlers();
	} );

	after( () => {
		mockServiceWorker.close();
	} );

	{
		let numberOfFetches = 0;
		const incrementResolutions = function () {
			numberOfFetches += 1;
		};
		const setUpStubs = () => {
			wikiStub.setZId(
				'Z400',
				{
					Z1K1: 'Z2',
					Z2K1: { Z1K1: 'Z6', Z6K1: 'Z400' },
					Z2K2: readJSON( testObjectsDir( 'Z400_type.json' ) )
				},
				/* error= */ false,
				/* ephemeral= */ true,
				/* delay= */ null,
				/* retrievalCallback= */ incrementResolutions
			);
		};
		const additionalAssertions = () => {
			assert.deepEqual( numberOfFetches, 1 );
		};
		const functionCall = {
			Z1K1: 'Z7',
			Z7K1: 'Z801',
			Z801K1: [
				'Z1',
				{
					Z1K1: 'Z400',
					Z400K1: 'noooo'
				},
				{
					Z1K1: 'Z400',
					Z400K1: 'the horror'
				},
				{
					Z1K1: 'Z400',
					Z400K1: 'THE HORROR'
				}
			]
		};
		attemptOrchestration(
			/* testName= */ 'only retrieves once',
			/* functionCall= */ functionCall,
			/* expectedResultFile= */ testOutputsDir( 'only-retrieve-once.json' ),
			/* expectedErrorFile= */ null,
			setUpStubs,
			/* expectedExtraMetadata= */ [],
			/* expectedMissingMetadata= */ [],
			/* implementationSelector= */ null,
			/* doValidate= */ true,
			/* skip= */ false,
			/* requestId= */ null,
			/* invariantZIDs= */ [],
			/* req= */ null,
			/* rateLimiter= */ null,
			additionalAssertions
		);
	}

	{
		const setUpStubs = () => {
			wikiStub.setZId(
				'Z401',
				() => {}, // Function cannot be parsed as JSON
				/* error= */ false,
				/* ephemeral= */ true,
				/* delay= */ null,
				/* retrievalCallback= */ null,
				/* doStringify= */ false
			);
		};
		const functionCall = {
			Z1K1: 'Z7',
			Z7K1: 'Z801',
			Z801K1: [
				'Z1',
				{
					Z1K1: 'Z401',
					Z401K1: 'noooo'
				},
				{
					Z1K1: 'Z401',
					Z401K1: 'the horror'
				},
				{
					Z1K1: 'Z401',
					Z401K1: 'THE HORROR'
				}
			]
		};
		attemptOrchestration(
			/* testName= */ 'tries to retrieve the unparsable',
			/* functionCall= */ functionCall,
			/* expectedResultFile= */ null,
			/* expectedErrorFile= */ testOutputsDir( 'fetch-with-bad-z401.json' ),
			setUpStubs,
			/* expectedExtraMetadata= */ [],
			/* expectedMissingMetadata= */ [],
			/* implementationSelector= */ null,
			/* doValidate= */ true,
			/* skip= */ false,
			/* requestId= */ null,
			/* invariantZIDs= */ [],
			/* req= */ null,
			/* rateLimiter= */ null,
			/* additionalAssertions= */ null,
			/* softMaches= */ [
				[
					[ 'Z5K2', 'Z502K2' ],
					( errorString ) => errorString.match( /SyntaxError.*\n\s*at JSON.parse/ ) !== null
				]
			]
		);
	}

} );
