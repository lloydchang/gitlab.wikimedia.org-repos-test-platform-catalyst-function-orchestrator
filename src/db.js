'use strict';

const { error, makeErrorInNormalForm } = require( '../function-schemata/javascript/src/error.js' );
const fetch = require( '../lib/fetch.js' );
const {
	makeMappedResultEnvelope,
	wrapInQuote,
	isLexemeId,
	isLexemeFormId
} = require( '../function-schemata/javascript/src/utils.js' );
const normalize = require( '../function-schemata/javascript/src/normalize.js' );
const { convertLexeme, convertLexemeForm } = require( './transform.js' );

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
		this.referenceMap = new Map();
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
		const dereferenced = new Map();

		// Resolve references to builtins directly within the orchestrator.
		for ( const ZID of unresolved ) {
			const builtin = resolveBuiltinReference( ZID );
			const previouslyDereferenced = this.referenceMap.get( ZID );
			let dereferencedZObject;
			if ( builtin !== null ) {
				dereferencedZObject = makeMappedResultEnvelope( { Z2K1: { Z1K1: 'Z6', Z6K1: ZID }, Z2K2: builtin } );
			} else if ( previouslyDereferenced !== undefined ) {
				dereferencedZObject = previouslyDereferenced;
			}
			if ( dereferencedZObject !== undefined ) {
				unresolved.delete( ZID );
				dereferenced.set( ZID, dereferencedZObject );
			}
		}

		// Otherwise, consult the wiki.
		if ( ( this.wikiUri_ !== null ) && ( unresolved.size > 0 ) ) {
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

			if ( this.logThis_ ) {
				const logMessage = `orchestrator start fetching ZIDs <${ zIDsToFetch }> from URI <${ this.wikiUri_ }> with host <${ this.wikifunctionsVirtualHost_ }> ...`;
				this.logThis_( 'debug', logMessage );
			}
			const fetched = await fetch( url, fetchOptions );
			if ( this.logThis_ ) {
				const logMessage = `... orchestrator final fetching ZIDs <${ zIDsToFetch }>`;
				this.logThis_( 'debug', logMessage );
			}
			const result = await fetched.json();

			await Promise.all( [ ...unresolved ].map( async ( ZID ) => {
				const fetchResult = result[ ZID ];
				if ( fetchResult === undefined ) {
					const Z5 = makeMappedResultEnvelope(
						null,
						makeErrorInNormalForm(
							error.zid_not_found,
							[ ZID ]
						)
					);
					dereferenced.set( ZID, Z5 );
					this.referenceMap.set( ZID, Z5 );
					return;
				}
				const zobject = JSON.parse( fetchResult.wikilambda_fetch );
				const normalized = normalize( zobject );
				dereferenced.set( ZID, normalized );
				this.referenceMap.set( ZID, normalized );
			} ) );
		}
		return dereferenced;
	}

	async dereferenceLexeme( LID ) {
		return await this.dereferenceWikidataEntity(
			LID,
			isLexemeId,
			convertLexeme
		);
	}

	async dereferenceLexemeForm( LFID ) {
		return await this.dereferenceWikidataEntity(
			LFID,
			isLexemeFormId,
			convertLexemeForm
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
			if ( err.type === 'invalid-json' ) {
				// TODO( T373413 ): Consider whether a Wikidata-specific error should be used here.
				zerror = makeErrorInNormalForm( error.zid_not_found, [ ID ] );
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
	 * If the ID doesn't exist in Wikidata, Wikidata returns an HTML "Not Found" message, which
	 * causes fetched.json() to throw a FetchError with type "invalid-json".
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
			const logMessage = `orchestrator start fetching Wikidata entity <${ ID }> from URI <${ this.wikidataUri_ }> with host <${ this.wikidataVirtualHost_ }> ...`;
			this.logThis_( 'debug', logMessage );
		}
		const fetched = await fetch( url, fetchOptions );
		if ( this.logThis_ ) {
			const logMessage = `... orchestrator finish fetching Wikidata entity <${ ID }>`;
			this.logThis_( 'debug', logMessage );
		}

		return await fetched.json();
	}
}

module.exports = { ReferenceResolver };
