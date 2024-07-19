'use strict';

const assert = require( '../utils/assert.js' );
const { getServerWithMocks, WIKI_URI } = require( '../utils/mockUtils.js' );

const { ReferenceResolver } = require( '../../src/db.js' );
const { makeVoid } = require( '../../function-schemata/javascript/src/utils.js' );

const storedZ400 = {
	Z1K1: { Z1K1: 'Z9', Z9K1: 'Z2' },
	Z2K1: { Z1K1: 'Z6', Z6K1: 'Z400' },
	Z2K2: { Z1K1: 'Z6', Z6K1: 'haaaaay' }
};

const storedZ420 = {
	Z1K1: { Z1K1: 'Z9', Z9K1: 'Z2' },
	Z2K1: { Z1K1: 'Z6', Z6K1: 'Z420' },
	Z2K2: { Z1K1: 'Z6', Z6K1: 'yaaaaay' }
};

describe( 'db.js: ReferenceResolver test', function () {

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

	it( 'respects logs', async () => {
		const setUpStubs = () => {
			wikiStub.setZId( 'Z400', storedZ400 );
			wikiStub.setZId( 'Z420', storedZ420 );
		};
		setUpStubs();
		const logs = [];
		const fakeLog = ( message ) => {
			logs.push( message );
		};
		const resolver = new ReferenceResolver(
			WIKI_URI,
			/* wikifunctionsVirtualHost= */ null,
			/* logThis= */ fakeLog );
		const resultMap = await resolver.dereference( [ 'Z400', 'Z420' ] );
		assert.deepEqual( resultMap.get( 'Z400' ).Z22K1, storedZ400 );
		assert.deepEqual( resultMap.get( 'Z420' ).Z22K1, storedZ420 );
		assert.deepEqual( logs, [
			'orchestrator start fetching ZIDs <Z400|Z420> ...',
			'... orchestrator final fetching ZIDs <Z400|Z420>'
		] );
	} );

	it( 'log times are spaced', async () => {
		const theDelay = 1000;
		const setUpStubs = () => {
			wikiStub.setZId(
				'Z400',
				storedZ400,
				/* error= */ false,
				/* ephemeral= */ true,
				/* delay= */ theDelay );
		};
		setUpStubs();
		const logs = [];
		const fakeLog = () => {
			logs.push( new Date() );
		};
		const resolver = new ReferenceResolver(
			WIKI_URI,
			/* wikifunctionsVirtualHost= */ null,
			/* logThis= */ fakeLog );
		await resolver.dereference( [ 'Z400' ] );
		const timeDelta = logs[ 1 ] = logs[ 0 ];
		assert.deepEqual( timeDelta > theDelay, true );
	} );

	it.skip( 'retrieves ZIDs when present, makes Z5 when not', async () => {
		// TODO (T370472): Fix MW stub and un-skip this test.
		const setUpStubs = () => {
			wikiStub.setZId( 'Z420', storedZ420 );
		};
		setUpStubs();
		const resolver = new ReferenceResolver( WIKI_URI );
		const resultMap = await resolver.dereference( [ 'Z400', 'Z420' ] );
		assert.deepEqual( resultMap.get( 'Z420' ).Z22K1, storedZ420 );
		assert.deepEqual( resultMap.get( 'Z400' ).Z22K1, makeVoid() );
	} );

} );
