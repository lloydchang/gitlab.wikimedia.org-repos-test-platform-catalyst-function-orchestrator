'use strict';

const {
	convertArrayToKnownTypedList,
	wrapInZ6,
	wrapInZ9,
	isLexemeId,
	isLexemeFormId
} = require( '../function-schemata/javascript/src/utils.js' );
const { getLanguageMap } = require( './builtins.js' );

const languageMap = getLanguageMap();

// ZIDs for the Wikidata-based types
const STATEMENT_TYPE = 'Z6003';
const STATEMENT_SUBJECT = 'Z6003K1';
const STATEMENT_PREDICATE = 'Z6003K2';
const STATEMENT_VALUE = 'Z6003K3';
const LEXEME_FORM_TYPE = 'Z6004';
const LEXEME_FORM_IDENTITY = 'Z6004K1';
const LEXEME_FORM_LEXEME = 'Z6004K2';
const LEXEME_FORM_REPRESENTATIONS = 'Z6004K3';
const LEXEME_FORM_GRAMMATICAL_FEATURES = 'Z6004K4';
const LEXEME_FORM_CLAIMS = 'Z6004K5';
const LEXEME_TYPE = 'Z6005';
const LEXEME_IDENTITY = 'Z6005K1';
const LEXEME_LEMMAS = 'Z6005K2';
const LEXEME_LANGUAGE = 'Z6005K3';
const LEXEME_LEXICAL_CATEGORY = 'Z6005K4';
const LEXEME_CLAIMS = 'Z6005K5';
const LEXEME_FORMS = 'Z6005K7';

// ZIDs for the Wikidata reference types
const ITEM_REF = 'Z6691';
const PROPERTY_REF = 'Z6692';
const LEXEME_FORM_REF = 'Z6694';
const LEXEME_REF = 'Z6695';

// TODO( T370072, T341628 ) Use these to support a more comprehensive retrieval & instantiation:
// const LEXEME_SENSES = 'Z6005K6';
// const ITEM_TYPE = 'Z6001';
// const PROPERTY_TYPE = 'Z6002';
// const LEXEME_SENSE = 'Z6006';
// const LEXEME_SENSE_REF = 'Z6696';

/**
 * Given the JSON returned from Wikidata for a lexeme, construct the corresponding ZObject
 * of type Wikidata lexeme.
 *
 * The thrown errors, indicating an invalid input, are defensive programming;
 * not supposed to happen.  A Lexeme should always have an ID, language, lexical
 * category, and at least one lemma. (But there can be Lexemes without forms and/or
 * senses.)
 *
 * See also:
 *   https://www.mediawiki.org/wiki/Wikibase/DataModel
 *   https://www.wikidata.org/wiki/Wikidata:Lexicographical_data/Documentation
 *   https://www.wikidata.org/wiki/Wikidata:Data_access
 *   https://www.mediawiki.org/wiki/Extension:WikibaseLexeme/Data_Model
 *   https://doc.wikimedia.org/WikibaseLexeme/master/php/md_docs_2topics_2json.html
 *   https://phabricator.wikimedia.org/T368654
 *
 * @param {Object} wdLexeme The JSON returned from Wikidata for a lexeme
 * @param {Function} logThis Logging function taking 2 arguments, level and message
 * @return {Object} A ZObject of type Wikidata lexeme, in normal form
 * @throws {Error} If wdLexeme is invalid (shouldn't happen)
 */
function convertLexeme( wdLexeme, logThis = null ) {
	const wfLexeme = { Z1K1: wrapInZ9( LEXEME_TYPE ) };

	if ( !wdLexeme.id ) {
		throw new Error( 'Lexeme from Wikidata has no id' );
	}
	if ( !isLexemeId( wdLexeme.id ) ) {
		throw new Error( `Lexeme from Wikidata has an invalid id: <${ wdLexeme.id }>` );
	}
	const wfLexemeRef = makeWDRef( LEXEME_REF, wdLexeme.id );
	wfLexeme[ LEXEME_IDENTITY ] = wfLexemeRef;

	if ( !wdLexeme.lemmas || Object.keys( wdLexeme.lemmas ).length === 0 ) {
		throw new Error( `Lexeme <${ wdLexeme.id }> has no lemmas` );
	}
	wfLexeme[ LEXEME_LEMMAS ] = convertLemmas( wdLexeme.lemmas, logThis );

	// We ignore the language element & take the language of the first lemma.
	wfLexeme[ LEXEME_LANGUAGE ] = getLexemeLanguage( wdLexeme );

	if ( !wdLexeme.lexicalCategory ) {
		throw new Error( `Lexeme <${ wdLexeme.id }> has no lexicalCategory` );
	}
	wfLexeme[ LEXEME_LEXICAL_CATEGORY ] = makeWDRef( ITEM_REF, wdLexeme.lexicalCategory );

	// Not sure whether there is guaranteed to be a claims property; we provide
	// an empty object if needed, to avoid having a missing LEXEME_CLAIMS.
	const wdClaims = wdLexeme.claims || {};
	wfLexeme[ LEXEME_CLAIMS ] = convertClaims( wfLexemeRef, wdClaims );

	const wfLexemeForms = [];
	if ( wdLexeme.forms ) {
		for ( const wdLexemeForm of wdLexeme.forms ) {
			wfLexemeForms.push( convertLexemeForm( wdLexemeForm ) );
		}
	}
	wfLexeme[ LEXEME_FORMS ] =
		convertArrayToKnownTypedList( wfLexemeForms, wrapInZ9( LEXEME_FORM_TYPE ) );

	return wfLexeme;
}

function convertLemmas( wdLemmas, logThis = null ) {
	const wfLemmas = [];
	for ( const key of Object.keys( wdLemmas ) ) {
		const wdLemma = wdLemmas[ key ];
		let wfLanguage;
		if ( wdLemma.language in languageMap ) {
			wfLanguage = wrapInZ9( languageMap[ wdLemma.language ] );
		} else {
			wfLanguage = makeZ60( wdLemma.language );
			if ( logThis ) {
				const logMessage = `No persistent Z60 for <${ wdLemma.language }>; making an inline Z60`;
				logThis( 'info', logMessage );
			}
		}
		wfLemmas.push( {
			Z1K1: wrapInZ9( 'Z11' ), // Monolingual text
			Z11K1: wfLanguage,
			Z11K2: wrapInZ6( wdLemma.value )
		} );
	}
	return {
		Z1K1: wrapInZ9( 'Z12' ),
		Z12K1: convertArrayToKnownTypedList( wfLemmas, wrapInZ9( 'Z11' ) )
	};
}

/**
 * Given the JSON returned from Wikidata for the value of a "claims" property, extract statements
 * we currently handle and transform them into a list of Z6003/'Wikidata statement'.
 *
 * The Wikidata JSON (wdClaims) is organized by property ID; e.g.:
 *   { "P123": [ list of statement objects involving P123 ]
 *     "P456": [ list of statement objects involving P456 ],
 *     etc. }
 * The statement objects do not mention the subject ID (which comes from the object containing the
 * claims), so we pass in wfSubjectRef from above.
 *
 * Each lexeme, lexeme form, lexeme sense, and possibly other entity types, can contain a "claims"
 * property, which can be an empty object {}.
 *
 * @param {Object} wfSubjectRef Instance of reference type, for the subject of the statements
 * @param {Object} wdClaims JSON returned from Wikidata for the value of a "claims" property
 * @return {Object} A ZList of Z6003/'Wikidata statement'
 */
function convertClaims( wfSubjectRef, wdClaims ) {
	const wfStatements = [];
	for ( const key of Object.keys( wdClaims ) ) {
		for ( const wdStatement of wdClaims[ key ] ) {
			const wfStatement = convertStatement( wfSubjectRef, wdStatement );
			if ( wfStatement ) {
				wfStatements.push( wfStatement );
			}
		}
	}
	return convertArrayToKnownTypedList( wfStatements, wrapInZ9( STATEMENT_TYPE ) );
}

function convertStatement( wfSubjectRef, wdStatement ) {
	if ( wdStatement.type === 'statement' && wdStatement.mainsnak ) {
		const snak = wdStatement.mainsnak;
		if ( snak.snaktype === 'value' && snak.datavalue && snak.datavalue.type === 'string' ) {
			const wfStatement = { Z1K1: wrapInZ9( STATEMENT_TYPE ) };
			wfStatement[ STATEMENT_SUBJECT ] = wfSubjectRef;
			wfStatement[ STATEMENT_PREDICATE ] = makeWDRef( PROPERTY_REF, snak.property );
			wfStatement[ STATEMENT_VALUE ] = wrapInZ6( snak.datavalue.value );
			return wfStatement;
		}
	}
	return null;
}

/**
 * Given the JSON returned from Wikidata for a lexeme form, construct the corresponding
 * ZObject of type Wikidata lexeme form.
 *
 * @param {Object} wdLexemeForm The JSON returned from Wikidata for a lexeme form
 * @param {Function} logThis Logging function taking 2 arguments, level and message
 * @return {Object} A ZObject of type Wikidata lexeme form, in normal form
 */
function convertLexemeForm( wdLexemeForm, logThis = null ) {
	const wfLexemeForm = { Z1K1: wrapInZ9( LEXEME_FORM_TYPE ) };

	if ( !wdLexemeForm.id ) {
		throw new Error( 'Lexeme form from Wikidata has no id' );
	}
	if ( !isLexemeFormId( wdLexemeForm.id ) ) {
		throw new Error( `Lexeme form from Wikidata has an invalid id: <${ wdLexemeForm.id }>` );
	}
	const wfLexemeFormRef = makeWDRef( LEXEME_FORM_REF, wdLexemeForm.id );
	wfLexemeForm[ LEXEME_FORM_IDENTITY ] = wfLexemeFormRef;

	const lexemeId = wdLexemeForm.id.match( /^(L[1-9]\d*)-(F[1-9]\d*)$/ )[ 1 ];
	wfLexemeForm[ LEXEME_FORM_LEXEME ] = makeWDRef( LEXEME_REF, lexemeId );

	// Representations have the same structure as lemmas, so we can reuse convertLemmas().
	// Not sure whether there is guaranteed to be at least one representation; we provide
	// an empty object if needed, to avoid having a missing K3.
	const wdRepresentations = wdLexemeForm.representations || {};
	wfLexemeForm[ LEXEME_FORM_REPRESENTATIONS ] = convertLemmas( wdRepresentations, logThis );

	// Each grammatical feature is a QID
	const wfFeatures = [];
	if ( wdLexemeForm.grammaticalFeatures ) {
		for ( const feature of wdLexemeForm.grammaticalFeatures ) {
			wfFeatures.push( makeWDRef( ITEM_REF, feature ) );
		}
	}
	wfLexemeForm[ LEXEME_FORM_GRAMMATICAL_FEATURES ] =
		convertArrayToKnownTypedList( wfFeatures, wrapInZ9( ITEM_REF ) );

	// Not sure whether there is guaranteed to be a claims property; we provide
	// an empty object if needed, to avoid having a missing LEXEME_FORM_CLAIMS.
	const wdClaims = wdLexemeForm.claims || {};
	wfLexemeForm[ LEXEME_FORM_CLAIMS ] =
		convertClaims( wfLexemeFormRef, wdClaims );

	return wfLexemeForm;
}

/**
 * Given the JSON returned from Wikidata for a lexeme, determine the most appropriate
 * Wikifunctions ZObject (of type Z60) representing the language of the lexeme.
 *
 * wdLexeme.language contains a QID. Because there's no perfect mapping from wdLexeme.language
 * to our Z60 instances, and it would be some effort to maintain such a mapping anyway, we
 * currently use a heuristic that should work for the vast majority of lexemes.
 *
 * If we fail to determine a known ZID (which should be very unusual), we return a
 * non-persistent Z60.
 *
 * See also: https://www.wikidata.org/wiki/Wikidata:Lexicographical_data/Documentation/Lexeme_languages
 * TODO( T373598 ): consider whether any other possible approaches might be better.
 *
 * @param {Object} wdLexeme The JSON returned from Wikidata for a lexeme
 * @param {Function} logThis Logging function taking 2 arguments, level and message
 * @return {Object} Z9/Reference or an instance of Z60 / Natural language
 */
function getLexemeLanguage( wdLexeme, logThis = null ) {
	const wdlemmas = wdLexeme.lemmas;
	// Get the IETF code from the first Lemma
	const code = Object.keys( wdlemmas )[ 0 ];
	if ( code in languageMap ) {
		return wrapInZ9( languageMap[ code ] );
	}

	if ( logThis ) {
		const logMessage = `No persistent Z60 for <${ code }> (lexeme <${ wdLexeme.id }>); making an inline Z60`;
		logThis( 'info', logMessage );
	}
	return makeZ60( code );
}

function makeZ60( code ) {
	return {
		Z1K1: wrapInZ9( 'Z60' ), // Natural language
		Z60K1: wrapInZ6( code )
	};
}

/**
 * @param {string} RefTypeZID The ZID for a Wikidata reference type (Z669x)
 * @param {string} WikidataID A Wikidata ID (e.g. L12345, L12345-F1, etc.)
 * @return {Object} An instance of the given reference type, containing the given ID
 */
function makeWDRef( RefTypeZID, WikidataID ) {
	const WikidataIDKey = RefTypeZID + 'K1';
	const ref = {
		Z1K1: wrapInZ9( RefTypeZID )
	};
	ref[ WikidataIDKey ] = wrapInZ6( WikidataID );
	return ref;
}

module.exports = {
	convertLexeme,
	convertLexemeForm
};
