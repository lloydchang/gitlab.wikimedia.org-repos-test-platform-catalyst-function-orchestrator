'use strict';

const assert = require( '../../../utils/assert.js' );

const { isZ24 } = require( '../../../../src/utils.js' );
const { orchestrate } = require( '../../../../src/orchestrate.js' );
const { readJSON } = require( '../../../../src/fileUtils.js' );

const { getServerWithMocks, getTestInvariants, WIKI_URI, WIKIDATA_URI } = require( '../../../utils/mockUtils.js' );
const { testObjectsDir, testWikidataDir } = require( '../../../utils/testFileUtils.js' );

// Lexeme L3435, augmented with a few more lemmas.
const L3435 = readJSON( testWikidataDir( 'L3435-multiple-lemmas.json' ) );

class CallCounter {

	constructor( callable ) {
		this.callable_ = callable;
		this.callCount_ = 0;
		Object.defineProperty( this, 'callCount', {
			get: function () {
				return this.callCount_;
			}
		} );
	}

	callIt( ...args ) {
		this.callCount_ += 1;
		return this.callable_( ...args );
	}

}

function getInvariantsAndInjectedFunctions() {
	const { runTypeValidatorDynamic } = require( '../../../../src/validation.js' );
	const { eagerlyEvaluate, resolveDanglingReferences } = require(
		'../../../../src/execute.js' );
	const countedFunctions = [
		runTypeValidatorDynamic, eagerlyEvaluate, resolveDanglingReferences
	].map( ( func ) => new CallCounter( func ) );
	const [
		doValidateTypes, doEagerlyEvaluate, doResolveDanglingReferences
	] = countedFunctions.map( ( counter ) => counter.callIt.bind( counter ) );
	const invariants = getTestInvariants(
		{
			doValidate: true,
			remainingTime: 15,
			wikiUri: WIKI_URI,
			wikidataUri: WIKIDATA_URI,
			evaluatorUri: 'unimportant',
			requestId: 'call-count-test',
			doValidateTypes,
			doEagerlyEvaluate,
			doResolveDanglingReferences
		}
	);
	const [
		validateCounter, eagerCounter, resolveCounter
	] = countedFunctions;
	return {
		validateCounter, eagerCounter, resolveCounter, invariants
	};
}

describe( 'function call count test', () => {

	const {
		mockServiceWorker, wikiStub, wikidataStub
	} = getServerWithMocks();

	before( () => {
		mockServiceWorker.listen();
	} );

	afterEach( () => {
		wikiStub.reset();
		wikidataStub.reset();
		mockServiceWorker.resetHandlers();
	} );

	after( () => {
		mockServiceWorker.close();
	} );

	it( 'count calls when retrieving an LID', async () => {
		const {
			validateCounter, eagerCounter, resolveCounter, invariants
		} = getInvariantsAndInjectedFunctions();
		const functionCall = {
			Z1K1: 'Z7',
			Z7K1: 'Z6825',
			Z6825K1: {
				Z1K1: 'Z6095',
				Z6095K1: 'L3435'
			}
		};
		wikidataStub.setEntityId( 'L3435', L3435 );
		const envelope = await orchestrate( functionCall, invariants );
		assert.deepEqual( isZ24( envelope.Z22K1 ), false );
		assert.deepEqual( validateCounter.callCount, 1 );
		assert.deepEqual( eagerCounter.callCount, 2 );
		assert.deepEqual( resolveCounter.callCount, 1 );
	} );

	it( 'count calls when echoing a retrieved LID', async () => {
		const {
			validateCounter, eagerCounter, resolveCounter, invariants
		} = getInvariantsAndInjectedFunctions();
		const functionCall = {
			Z1K1: 'Z7',
			Z7K1: {
				Z1K1: 'Z8',
				Z8K1: [
					'Z17'
				],
				Z8K2: 'Z1',
				Z8K3: [
					'Z20'
				],
				Z8K4: [
					'Z14',
					{
						Z1K1: 'Z14',
						Z14K1: 'Z10000',
						Z14K2: {
							Z1K1: 'Z7',
							Z7K1: 'Z801',
							Z801K1: {
								Z1K1: 'Z7',
								Z7K1: 'Z6825',
								Z6825K1: {
									Z1K1: 'Z6095',
									Z6095K1: 'L3435'
								}
							}
						}
					}
				],
				Z8K5: 'Z10000'
			}
		};
		wikidataStub.setEntityId( 'L3435', L3435 );
		const envelope = await orchestrate( functionCall, invariants );
		assert.deepEqual( isZ24( envelope.Z22K1 ), false );
		assert.deepEqual( validateCounter.callCount, 3 );
		assert.deepEqual( eagerCounter.callCount, 5 );
		assert.deepEqual( resolveCounter.callCount, 1 );
	} );

	it( 'count calls when running a simple Echo', async () => {
		const {
			validateCounter, eagerCounter, resolveCounter, invariants
		} = getInvariantsAndInjectedFunctions();
		const functionCall = {
			Z1K1: 'Z7',
			Z7K1: 'Z801',
			Z801K1: 'oye'
		};
		wikidataStub.setEntityId( 'L3435', L3435 );
		const envelope = await orchestrate( functionCall, invariants );
		assert.deepEqual( isZ24( envelope.Z22K1 ), false );
		assert.deepEqual( validateCounter.callCount, 1 );
		assert.deepEqual( eagerCounter.callCount, 2 );
		assert.deepEqual( resolveCounter.callCount, 1 );
	} );

	it( 'count calls when Echoing a community-defined type', async () => {
		const {
			validateCounter, eagerCounter, resolveCounter, invariants
		} = getInvariantsAndInjectedFunctions();
		const integerType = readJSON( testObjectsDir( 'Z400_type.json' ) );
		const integerStoredObject = {
			Z1K1: 'Z2',
			Z2K1: { Z1K1: 'Z6', Z6K1: 'Z444' },
			Z2K2: integerType
		};
		wikiStub.setZId( 'Z400', integerStoredObject );
		const functionCall = {
			Z1K1: 'Z7',
			Z7K1: 'Z801',
			Z801K1: {
				Z1K1: 'Z400',
				Z400K1: '20'
			}
		};
		const envelope = await orchestrate( functionCall, invariants );
		assert.deepEqual( isZ24( envelope.Z22K1 ), false );
		assert.deepEqual( validateCounter.callCount, 1 );
		assert.deepEqual( eagerCounter.callCount, 2 );
		assert.deepEqual( resolveCounter.callCount, 1 );
	} );

} );
