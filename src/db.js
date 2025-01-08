'use strict';

const { error, makeErrorInNormalForm } = require( '../function-schemata/javascript/src/error.js' );
const fetch = require( '../lib/fetch.js' );
const {
	makeMappedResultEnvelope,
	wrapInQuote,
	isItemId,
	isLexemeId,
	isLexemeFormId,
	isLexemeSenseId
} = require( '../function-schemata/javascript/src/utils.js' );
const normalize = require( '../function-schemata/javascript/src/normalize.js' );
const { convertItem, convertLexeme, convertLexemeForm, convertLexemeSense } = require( './transform.js' );

class ReferenceResolver {

	constructor(
		wikiUri,
		wikidataUri,
		wikifunctionsVirtualHost = null,
		wikidataVirtualHost = null,
		logThis = null,
		useWikidata = false
	) {
		this.wikiUri_ = wikiUri;
		this.wikidataUri_ = wikidataUri;
		this.wikifunctionsVirtualHost_ = wikifunctionsVirtualHost;
		this.wikidataVirtualHost_ = wikidataVirtualHost;
		this.referencePreCache = new Map();
		this.referenceCache = new Map();
		this.useWikidata_ = useWikidata;
		this.logThis_ = logThis;
	}

	/**
	 * Gets the ZObjects of a list of ZIDs.
	 *
	 * @param {Array} ZIDs A list of ZIDs to fetch.
	 * @return {Object} An object mapping ZIDs to Z22s (envelopes)
	 */
	async dereferenceZObjects( ZIDs ) {
		// Importing here instead of at top-level to avoid circular reference.
		const { resolveBuiltinReference } = require( './builtins.js' );
		const unresolved = new Set( ZIDs );
		const toResolve = new Set();
		const dereferenced = new Map();
		const resolutionPromises = [];

		for ( const ZID of unresolved ) {
			// Case 1: Object is already in the cache, so just return that.
			const previouslyDereferenced = this.referenceCache.get( ZID );
			if ( previouslyDereferenced !== undefined ) {
				dereferenced.set( ZID, previouslyDereferenced );
				continue;
			}

			// Case 2: Object is a built-in, so the reference can be resolved
			// directly within the orchestrator without performing a fetch.
			const builtin = resolveBuiltinReference( ZID );
			if ( builtin !== null ) {
				const builtinZ2 = makeMappedResultEnvelope( { Z2K1: { Z1K1: 'Z6', Z6K1: ZID }, Z2K2: builtin } );
				this.referenceCache.set( ZID, builtinZ2 );
				dereferenced.set( ZID, builtinZ2 );
				continue;
			}

			// Case 3: Object is already being dereferenced elsewhere.
			// Wait for that to finish, then retrieve from the regular cache.
			const preCachePromise = this.referencePreCache.get( ZID );
			if ( preCachePromise !== undefined ) {
				const { promiseForZID } = preCachePromise;
				resolutionPromises.push( ( async () => {
					await promiseForZID;
					dereferenced.set( ZID, this.referenceCache.get( ZID ) );
				} )() );
				continue;
			}

			// Case 4: This is the first time we've heard of this ZID.
			// Mark it for resolution.
			toResolve.add( ZID );
			let resolveForZID;
			const promiseForZID = new Promise( ( resolve ) => {
				resolveForZID = resolve;
			} );
			this.referencePreCache.set( ZID, {
				resolveForZID,
				promiseForZID
			} );
		}

		// If there are any ZIDs still to resolve, consult the wiki.
		if ( ( this.wikiUri_ !== null ) && ( toResolve.size > 0 ) ) {
			const url = new URL( this.wikiUri_ );
			url.searchParams.append( 'action', 'wikilambda_fetch' );
			url.searchParams.append( 'format', 'json' );
			// (T362271) Manually set the ignored 'uselang' value to 'content', so requests cache
			url.searchParams.append( 'uselang', 'content' );
			const zIDsToFetch = [ ...unresolved ].join( '|' );
			url.searchParams.append( 'zids', zIDsToFetch );

			const fetchOptions = { method: 'GET' };
			if ( this.wikifunctionsVirtualHost_ !== null ) {
				fetchOptions.headers = { Host: this.wikifunctionsVirtualHost_ };
			}

			const fetchPromise = ( async () => {
				if ( this.logThis_ ) {
					const logMessage = `orchestrator start fetching ZIDs <${ zIDsToFetch }> from URI <${ url.toString() }> with host <${ this.wikifunctionsVirtualHost_ }> ...`;
					this.logThis_( 'debug', logMessage );
				}
				const fetched = await fetch( url, fetchOptions );
				if ( this.logThis_ ) {
					const logMessage = `... orchestrator final fetching ZIDs <${ zIDsToFetch }>`;
					this.logThis_( 'debug', logMessage );
				}
				const fetchedJSON = await fetched.json();
				return fetchedJSON;
			} )();
			resolutionPromises.push( fetchPromise );

			for ( const ZID of toResolve ) {
				resolutionPromises.push( ( async () => {
					const result = await fetchPromise;
					const fetchResult = result[ ZID ];
					let dereferencedZObject;
					if ( fetchResult === undefined ) {
						dereferencedZObject = makeMappedResultEnvelope(
							null,
							makeErrorInNormalForm(
								error.zid_not_found,
								[ ZID ]
							)
						);
					} else {
						const zobject = JSON.parse( fetchResult.wikilambda_fetch );
						dereferencedZObject = normalize( zobject );
					}
					dereferenced.set( ZID, dereferencedZObject );
					this.referenceCache.set( ZID, dereferencedZObject );
					// Value for ZID is now set in this.referenceCache,
					// so we can resolve the corresponding pre-cache Promise.
					const { resolveForZID } = this.referencePreCache.get( ZID );
					resolveForZID();
				} )() );
			}
		}

		await Promise.all( resolutionPromises );
		return dereferenced;
	}

	/**
	 * Gets the ZObject (instance of Z6001) corresponding to the item with the given ID.
	 *
	 * @param {string} IID Wikidata entity identifier to fetch.
	 * @return {Promise} Z22 (envelope), containing the desired ZObject or an error
	 */
	async dereferenceItem( IID ) {
		return await this.dereferenceWikidataEntity(
			IID,
			isItemId,
			convertItem
		);
	}

	/**
	 * Gets the ZObject (instance of Z6004) corresponding to the lexeme form with the given ID.
	 *
	 * @param {string} LFID Wikidata entity identifier to fetch.
	 * @return {Promise} Z22 (envelope), containing the desired ZObject or an error
	 */
	async dereferenceLexemeForm( LFID ) {
		return await this.dereferenceWikidataEntity(
			LFID,
			isLexemeFormId,
			convertLexemeForm
		);
	}

	/**
	 * Gets the ZObject (instance of Z6005) corresponding to the lexeme with the given ID.
	 *
	 * @param {string} LID to fetch.
	 * @return {Promise} Z22 (envelope), containing the desired ZObject or an error
	 */
	async dereferenceLexeme( LID ) {
		return await this.dereferenceWikidataEntity(
			LID,
			isLexemeId,
			convertLexeme
		);
	}

	/**
	 * Gets the ZObject (instance of Z6006) corresponding to the lexeme sense with the given ID.
	 *
	 * @param {string} LSID Wikidata entity identifier to fetch.
	 * @return {Promise} Z22 (envelope), containing the desired ZObject or an error
	 */
	async dereferenceLexemeSense( LSID ) {
		return await this.dereferenceWikidataEntity(
			LSID,
			isLexemeSenseId,
			convertLexemeSense
		);
	}

	/**
	 * Retrieves JSON for the given Wikidata identifier ID, which must exist on Wikidata,
	 * and constructs the corresponding ZObject.
	 *
	 * @param {string} ID Wikidata entity identifier to fetch.
	 * @param {Function} isValidId string=>boolean function to check the ID's lexical correctness
	 * @param {Function} convertToZObject Object=>Object fn to convert Wikidata JSON => ZObject
	 * @return {Promise} Z22 (envelope), containing the desired ZObject or an error
	 */
	async dereferenceWikidataEntity( ID, isValidId, convertToZObject ) {
		if ( this.useWikidata_ === false ) {
			return makeMappedResultEnvelope(
				null,
				// TODO( T373413 ): Consider whether a Wikidata-specific error should be used here.
				makeErrorInNormalForm( error.unknown_error, [ 'Wikidata retrieval is currently disabled' ] )
			);
		}
		if ( !isValidId( ID ) ) {
			if ( this.logThis_ ) {
				const logMessage = `User requested invalid Wikidata entity ID <${ ID }>`;
				this.logThis_( 'info', logMessage );
			}
			return makeMappedResultEnvelope(
				null,
				// TODO( T373413 ): Consider whether a Wikidata-specific error should be used here.
				makeErrorInNormalForm( error.invalid_zreference, [ ID ] )
			);
		}

		let result;
		try {
			result = await this.retrieveWikidataEntity( ID );
			result = result.entities[ ID ];
		} catch ( err ) {
			if ( this.logThis_ ) {
				const logMessage = `Caught error in dereferenceWikidataEntity:\n  ${ err }`;
				this.logThis_( 'error', logMessage );
			}
			let zerror;
			if ( err.type === 'not-found' ) {
				// TODO( T373413 ): Consider whether a Wikidata-specific error should be used here.
				zerror = makeErrorInNormalForm( error.zid_not_found, [ ID ] );
			} else if ( err.type === 'invalid-json' ) {
				// TODO( T373413 ): Consider whether a Wikidata-specific error should be used here.
				zerror = makeErrorInNormalForm( error.invalid_json, [ ID ] );
			} else {
				zerror = makeErrorInNormalForm( error.unknown_error, [ err.message ] );
			}
			return makeMappedResultEnvelope( null, zerror );
		}

		try {
			const zobject = convertToZObject( result );
			return makeMappedResultEnvelope( zobject, null );
		} catch ( err ) {
			if ( this.logThis_ ) {
				const logMessage = `Caught JSON error in dereferenceWikidataEntity:\n  ${ err }`;
				this.logThis_( 'error', logMessage );
			}
			return makeMappedResultEnvelope(
				null,
				// TODO( T373413 ): Consider whether a Wikidata-specific error should be used here.
				makeErrorInNormalForm( error.invalid_json, [ err.message, wrapInQuote( result ) ] )
			);
		}
	}

	/**
	 * Gets the JSON for a given Wikidata entity identifier, which must exist on Wikidata.
	 * The JSON returned has the form { entities: { ID: { <entity> } } }
	 *
	 * If the ID doesn't exist in Wikidata, Wikidata returns a 404, so we throw a custom Error with
	 * type "not-found". If it returns a 200 but isn't valid JSON, we throw one with "invalid-json".
	 *
	 * @param {string} ID A Wikidata entity identifier to fetch
	 * @return {Promise} An object containing the JSON representation of the given entity
	 * @throws {Error} If wikidataUri_ is null, or if fetch returns invalid JSON
	 */
	async retrieveWikidataEntity( ID ) {
		if ( this.wikidataUri_ === null ) {
			throw new Error( 'wikidataUri has no value' );
		}

		const url = new URL( this.wikidataUri_ );
		url.pathname = '/wiki/Special:EntityData/' + ID + '.json';
		const fetchOptions = { method: 'GET' };
		if ( this.wikidataVirtualHost_ !== null ) {
			fetchOptions.headers = { Host: this.wikidataVirtualHost_ };
		}

		if ( this.logThis_ ) {
			const logMessage = `orchestrator start fetching Wikidata entity <${ ID }> from URI <${ url.toString() }> with host <${ this.wikidataVirtualHost_ }> ...`;
			this.logThis_( 'debug', logMessage );
		}
		const fetched = await fetch( url, fetchOptions );
		if ( this.logThis_ ) {
			const logMessage = `... orchestrator finish fetching Wikidata entity <${ ID }>`;
			this.logThis_( 'debug', logMessage );
		}

		// If we got back a 404, return a proper error
		if ( fetched.status === 404 ) {
			const error = new Error( `Fetched Wikidata entity <${ ID }> entity not found` );
			// Note that this isn't a standard property, we're just mucking with the Error object
			error.type = 'not-found';
			throw error;
		}

		const fetchedString = await fetched.text();

		// If we didn't get JSON back over the wire, e.g. a network issue, return an error
		if ( !fetchedString.startsWith( '{' ) ) {
			const logMessage = `Fetched Wikidata entity for <${ ID }> isn't JSON; value: <${ fetchedString }>`;
			this.logThis_( 'error', logMessage );

			const error = new Error( logMessage );
			// Note that this isn't a standard property, we're just mucking with the Error object
			error.type = 'invalid-json';
			throw error;
		}

		return JSON.parse( fetchedString );
	}
}

module.exports = { ReferenceResolver };
